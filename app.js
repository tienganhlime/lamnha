
// V3.2: dien hai gia tri ben duoi mot lan truoc khi upload GitHub.
// CANH BAO: GitHub Pages cong khai ca URL va ma truy cap neu dien vao day.
var DEFAULT_BACKEND_URL = 'https://script.google.com/macros/s/AKfycbyU5-Wubf28PwlcR8sNKqAk3uCRh-6nJXfbkXA_U_SR4D84KVwy-gEiNLZAhesZ_qM/exec';
var DEFAULT_ACCESS_KEY = 'da854416b27f43e19ecbbe36c2520bc784e4eb7f70134bcab6e4b16e9b397aec';
var CONN_KEY='saleHunter.v3.connection';
function readConnection(){
  var url=DEFAULT_BACKEND_URL.trim(), key=DEFAULT_ACCESS_KEY.trim();
  if(validEndpoint(url)&&key&&key!=='DAN_MA_TRUY_CAP_VAO_DAY'){
    return {url:url,key:key};
  }
  var p=new URLSearchParams(location.hash.slice(1));
  if(p.has('sh-url')&&p.has('sh-key')){
    var incoming={url:p.get('sh-url'),key:p.get('sh-key')};
    if(validEndpoint(incoming.url)&&incoming.key){
      try{localStorage.setItem(CONN_KEY,JSON.stringify(incoming));history.replaceState(null,'',location.pathname+location.search);}catch(e){}
      return incoming;
    }
  }
  try{var c=JSON.parse(localStorage.getItem(CONN_KEY)||'null');return c&&c.url&&c.key?c:null;}catch(e){return null;}
}
function quickLink(c){var u=new URL(location.href);u.hash=new URLSearchParams({'sh-url':c.url,'sh-key':c.key}).toString();return u.href;}
async function copyQuickLink(){
  if(!connection||!connection.url||!connection.key){alert('Hãy kết nối cloud thành công một lần trước khi tạo link mở nhanh.');return;}
  var url=quickLink(connection);
  try{await navigator.clipboard.writeText(url);toast('Đã sao chép link mở nhanh. Chỉ lưu ở nơi riêng tư.');}
  catch(e){window.prompt('Sao chép link riêng tư này:',url);}
}

function validEndpoint(u){return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u);}
async function remoteCall(name,args,conn){var c=conn||connection;if(!c||!validEndpoint(c.url))throw Error('Chưa cấu hình URL Apps Script /exec.');var ctl=new AbortController();var timer=setTimeout(()=>ctl.abort(),name==='refreshPrices'||name==='refreshSource'?270000:name==='analyzeImages'?120000:45000);try{var r=await fetch(c.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({v:3,key:c.key,action:name,args:args||[]}),credentials:'omit',redirect:'follow',cache:'no-store',signal:ctl.signal});if(!r.ok)throw Error('HTTP '+r.status);var txt=await r.text();var result;try{result=JSON.parse(txt);}catch(e){throw Error('Backend không trả JSON. Kiểm tra URL /exec, phiên bản V3 và quyền Anyone.');}if(!result.ok)throw Error(result.error||'Backend báo lỗi');return result.data;}catch(e){if(e.name==='AbortError')throw Error('Hết thời gian chờ. Nếu đang lưu, tải lại dữ liệu để kiểm tra trước khi thử lại.');if(e instanceof TypeError)throw Error('Không kết nối được Apps Script (mạng/CORS). Kiểm tra URL /exec, quyền Anyone và bản triển khai mới. Không tự lưu lại để tránh trùng.');throw e;}finally{clearTimeout(timer);}}
function connectDialog(){var d=document.getElementById('connect-dialog');d.innerHTML='<h2>🌸 Kết nối dữ liệu riêng</h2><p class="muted">Không cần đăng nhập Google trên website. Kết nối một lần, sau đó sao chép link mở nhanh để dùng trên thiết bị khác. Giữ link riêng tư.</p><form id="connect-form"><label>URL Google Apps Script /exec<input name="endpoint" type="url" required placeholder="https://script.google.com/macros/s/.../exec"></label><label>Mã truy cập từ hàm setupV3<input name="access" type="password" autocomplete="off" required></label><p id="connect-status" role="status"></p><div class="actions"><button type="submit">Kiểm tra & kết nối</button><button type="button" onclick="document.getElementById(\'connect-dialog\').close()">Đóng</button><button type="button" onclick="copyQuickLink()">🔗 Sao chép link mở nhanh</button><button type="button" onclick="disconnectCloud()">Dùng thử cục bộ</button></div></form>';var f=d.querySelector('form');f.endpoint.value=connection?connection.url:(validEndpoint(DEFAULT_BACKEND_URL)?DEFAULT_BACKEND_URL:'');f.access.value=connection?connection.key:'';f.onsubmit=async function(e){e.preventDefault();var c={url:f.endpoint.value.trim(),key:f.access.value.trim()};var s=d.querySelector('#connect-status');if(!validEndpoint(c.url)){s.textContent='Dán URL /exec chính thức, không dùng /dev hoặc link chỉnh sửa.';return;}var b=f.querySelector('button[type=submit]');b.disabled=true;s.textContent='Đang kiểm tra kết nối…';try{var data=await remoteCall('getData',[],c);if(!data||!Array.isArray(data.products))throw Error('Backend trả dữ liệu không đúng phiên bản.');localStorage.setItem(CONN_KEY,JSON.stringify(c));connection=c;cloud=true;D=data;thumbCache.clear();d.close();render();toast('Đã kết nối dữ liệu cloud');}catch(err){s.textContent=err.message;}finally{b.disabled=false;}};d.showModal();}
function disconnectCloud(){if(cloud&&!confirm('Chuyển sang dữ liệu thử riêng trên trình duyệt? Dữ liệu Google Sheets vẫn giữ nguyên.'))return;localStorage.removeItem(CONN_KEY);connection=null;cloud=false;thumbCache.clear();document.getElementById('connect-dialog').close();startApp();}
function startApp(){load().catch(function(e){document.getElementById('mode-label').textContent='● Kết nối lỗi';document.getElementById('main').innerHTML='<div class="notice cloud-error">'+E(e.message)+'</div><div class="actions"><button onclick="startApp()">Thử lại</button><button onclick="connectDialog()">Sửa kết nối</button></div>';});}
var thumbCache=new Map();
function hydrateThumbs(){if(!cloud)return;document.querySelectorAll('img[data-drive]').forEach(function(el){var id=el.dataset.drive;if(!thumbCache.has(id))thumbCache.set(id,remoteCall('readProductPhoto',[id]).catch(function(){thumbCache.delete(id);return null;}));thumbCache.get(id).then(function(data){if(data&&el.isConnected){el.src=data;el.hidden=false;}});});}
function evidence(urls){if(!Array.isArray(urls)||!urls.length)return '';return '<div class="deal-evidence"><small>Ảnh đã lưu: </small>'+urls.map(function(u,i){return link(u,'Ảnh '+(i+1)+' (Drive)');}).join(' ')+'</div>';}
window.addEventListener('error',function(e){if(e.message&&!document.getElementById('nav').children.length){document.getElementById('main').textContent='Lỗi khởi tạo: '+e.message;}});


var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __read = (this && this.__read) || function (o, n) {
    var m = typeof Symbol === "function" && o[Symbol.iterator];
    if (!m) return o;
    var i = m.call(o), r, ar = [], e;
    try {
        while ((n === void 0 || n-- > 0) && !(r = i.next()).done) ar.push(r.value);
    }
    catch (error) { e = { error: error }; }
    finally {
        try {
            if (r && !r.done && (m = i["return"])) m.call(i);
        }
        finally { if (e) throw e.error; }
    }
    return ar;
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
var __values = (this && this.__values) || function(o) {
    var s = typeof Symbol === "function" && Symbol.iterator, m = s && o[s], i = 0;
    if (m) return m.call(o);
    if (o && typeof o.length === "number") return {
        next: function () {
            if (o && i >= o.length) o = void 0;
            return { value: o && o[i++], done: !o };
        }
    };
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
};
var _a;
var $ = function (s) { return document.querySelector(s); }, E = function (s) { return String(s !== null && s !== void 0 ? s : '').replace(/[&<>"']/g, function (x) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]); }); }, N = function (x) { return Number(x) || 0; }, money = function (x) { return N(x).toLocaleString('vi-VN') + ' đ'; }, datefmt = function (x) { return x ? new Date(x).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—'; }, uid = function () { var _a, _b; return ((_b = (_a = globalThis.crypto) === null || _a === void 0 ? void 0 : _a.randomUUID) === null || _b === void 0 ? void 0 : _b.call(_a)) || Date.now() + '-' + Math.random(); }, cloud = false;
var connection = readConnection(); cloud = !!connection;
var D, tab = 'dash', filter = 'all', histId = 'robot-pro', days = 60, kindFilter = 'checkout', modelFilter = '', platformFilter = '', images = [], busy = false, search = '', pendingText = '';
var tabs = { dash: 'Tổng quan', hunt: 'Săn hôm nay', products: 'Sản phẩm', capture: 'Đọc ảnh deal', sources: 'Nguồn giá', history: 'Lịch sử', voucher: 'Voucher', orders: 'Mua & bảo hành', settings: 'Cài đặt' };
function defaultProducts() { return [{ "id": "fr", "group": "rental", "name": "Tủ lạnh Funiki 120 hoặc 130L", "model": "", "qty": 15, "target": 3200000, "targetLow": 3000000, "icon": "fridge", "notes": "Chọn 120L hoặc 130L; xác nhận mã model trước khi so giá.", "active": true, "imageUrl": "https://bizweb.dktcdn.net/thumb/1024x1024/100/490/762/products/ckeditor-5181431.jpg?v=1693056270710", "imageSource": "https://manosavietnam.vn/tu-lanh-funiki-fr-132ci" }, { "id": "ac", "group": "rental", "name": "Điều hòa Funiki 1 chiều 9.000 BTU", "model": "", "qty": 15, "target": 4000000, "targetLow": 0, "icon": "ac", "notes": "Giá mục tiêu chưa gồm vật tư lắp đặt.", "active": true, "imageUrl": "https://kysudienmay.com/storage/product/14261/dieu-hoa-funiki-9000-btu-1-chieu-hsc-09-tmu-mat-lanh-dieu-khien-cuc-nong.webp", "imageSource": "https://kysudienmay.com/dieu-hoa-funiki-9000btu-1-chieu-hsc09tmu" }, { "id": "wh", "group": "rental", "name": "Bình nước nóng Rossi 20L", "model": "", "qty": 15, "target": 1200000, "targetLow": 1100000, "icon": "heater", "notes": "Kiểm tra bảo hành cho phòng thuê và lắp đặt an toàn.", "active": true, "imageUrl": "https://file.hstatic.net/1000195956/file/bnn_arte_2-1_115ac727a0994f0a91e0d5374516b506_grande.png", "imageSource": "https://www.daithanhgroup.vn/blogs/news/tu-van-chon-binh-nong-lanh-rossi-20l-ngang-phu-hop-nhu-cau-va-tui-tien" }, { "id": "cook", "group": "rental", "name": "Bếp từ đơn Sunhouse", "model": "", "qty": 15, "target": 0, "targetLow": 0, "icon": "hob", "notes": "Chưa chốt model và giá.", "active": true, "imageUrl": "https://bizweb.dktcdn.net/thumb/grande/100/349/954/products/bep-tu-shd6161-4-1736930813459.jpg?v=1738897324973", "imageSource": "https://hangbep.com/bep-dien-tu-sunhouse-shd6161" }, { "id": "hood", "group": "rental", "name": "Máy hút mùi phòng thuê", "model": "", "qty": 15, "target": 2000000, "targetLow": 1500000, "icon": "hood", "notes": "Chưa chọn loại; ưu tiên dễ vệ sinh, đủ công suất, phù hợp kích thước bếp.", "active": true, "imageUrl": "https://cdn.mediamart.vn/images/product/may-hut-mui-kinh-cong-70cm-sunhouse-shb72072-mt-cam-ung_0bf38afb.jpg", "imageSource": "https://mediamart.vn/may-hut-khoi-hut-mui/ma-y-hu-t-mu-i-ki-nh-cong-70cm-sunhouse-shb72072-mt-cam-ung" }, { "id": "rwash", "group": "rental", "name": "Máy giặt LG 9kg – dùng chung", "model": "", "qty": 2, "target": 0, "targetLow": 0, "icon": "washer", "notes": "2 chiếc dùng chung cho cả khu phòng thuê.", "active": true, "imageUrl": "https://cdn.mediamart.vn/images/product/may-giat-long-ngang-lg-inverter-9kg-fb1209s5m_799c2e9b.webp", "imageSource": "https://mediamart.vn/may-giat/may-giat-long-ngang-lg-inverter-9kg-fb1209s5m" }, { "id": "robot-pro", "group": "home", "name": "Robot hút bụi Roborock Edge 2 Pro", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "robot", "notes": "Cần xác nhận tên model chính thức (Edge 2 và Qrevo 2 Pro là các tên khác nhau). Mốc 15 triệu của Edge 2 trước đây chưa xác minh, không mặc định áp cho Pro.", "active": true, "imageUrl": "", "imageSource": "" }, { "id": "wash", "group": "home", "name": "Máy giặt LG 9kg", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "washer", "notes": "Chưa chốt mã máy.", "active": true, "imageUrl": "https://cdn.mediamart.vn/images/product/may-giat-long-ngang-lg-inverter-9kg-fb1209s5m_799c2e9b.webp", "imageSource": "https://mediamart.vn/may-giat/may-giat-long-ngang-lg-inverter-9kg-fb1209s5m" }, { "id": "pf", "group": "home", "name": "Tủ lạnh âm tường 4 cánh Panasonic", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "fridge4", "notes": "Tham khảo các mã XZ520, XZ550, XZ590; chưa chốt.", "active": true, "imageUrl": "https://cdn.mediamart.vn/images/product/tu-lanh-panasonic-4-cua-inverter-520-lit-nr-xz590hgkv_6b7cdafb.png", "imageSource": "https://mediamart.vn/tu-lanh-panasonic-4-cua-inverter-520-lit-nr-xz590hgkv" }, { "id": "dw", "group": "home", "name": "Máy rửa bát Bosch Series 6 hoặc GrandX", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "dish", "notes": "Chọn 1 chiếc, so sánh tính năng và bảo hành.", "active": true, "imageUrl": "https://kitchencare.com.vn/public/2025/03/04e.jpg", "imageSource": "https://kitchencare.com.vn/san-pham/may-rua-bat-bosch-sms6eci04e" }, { "id": "oven", "group": "home", "name": "Nồi chiên hơi nước", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "oven", "notes": "Tham khảo dung tích 20L, Bear / Olivo.", "active": true, "imageUrl": "https://ayden.sgp1.digitaloceanspaces.com/ktstore/media/1697507438.png", "imageSource": "https://www.kemuditimur.com/" }, { "id": "water", "group": "home", "name": "Máy lọc nước Karofi", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "water", "notes": "Chưa chốt model.", "active": true, "imageUrl": "https://bizweb.dktcdn.net/thumb/1024x1024/100/402/666/products/may-loc-nuoc-ro-karofi-kaq-u50k.jpg?v=1743848942973", "imageSource": "https://phuonganhwater.com/may-loc-nuoc-ro-karofi-kaq-u50k-de-gam-10-loi" }, { "id": "micro", "group": "home", "name": "Lò vi sóng Samsung", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "micro", "notes": "Chưa chốt model.", "active": true, "imageUrl": "https://ecatalog-media.homepro.co.th/homepro/ART_IMAGE/10/596/1059639/447x447/09052025_1059639%24Imagec1.jpg", "imageSource": "https://www.homepro.co.th/p/1059639?lang=en" }, { "id": "hac9", "group": "home", "name": "Điều hòa Daikin 2 chiều 9.000 BTU", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "ac", "notes": "Chưa chốt model.", "active": true, "imageUrl": "https://greenair.com.vn/media/product/3940_9000_2_chi__u_fin_daikin.jpg", "imageSource": "https://greenair.com.vn/dieu-hoa-daikin-9000-2-chieu-inverter-fthf25xvmv.html" }, { "id": "hac12", "group": "home", "name": "Điều hòa Daikin 2 chiều 12.000 BTU", "model": "", "qty": 2, "target": 0, "targetLow": 0, "icon": "ac", "notes": "Cần 2 chiếc; chưa chốt model.", "active": true, "imageUrl": "https://bizweb.dktcdn.net/100/487/147/products/6233-i-u-h-a-daikin-2-chi-u-12000btu-inverter-gas-r32-fthf35xvmv-m-i-2024.jpg?v=1753087623667", "imageSource": "https://giadaily.com/dieu-hoa-daikin-2-chieu-12000btu-inverter-gas-r32-fthf35xvmv-moi-2024" }, { "id": "tv", "group": "home", "name": "Tivi 55–60 inch (Android TV)", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "tv", "notes": "Chưa chốt hãng; kiểm tra hệ điều hành và kích thước.", "active": true, "imageUrl": "https://product.hstatic.net/1000400636/product/1_19e8ddeef6b34f3ea48e4b72a27a4ae5_master.jpg", "imageSource": "https://dienmaychinhhanggiare.vn/products/android-tivi-aqua-4k-55-inch-aqt55d67ug" }, { "id": "hhood", "group": "home", "name": "Máy hút mùi công suất cao, tự làm sạch", "model": "", "qty": 1, "target": 0, "targetLow": 0, "icon": "hood", "notes": "Cần xác minh công suất hút và tính năng tự làm sạch thực tế. Ảnh tham khảo kiểu hút mùi chữ T tự làm sạch, không phải model đề xuất mua.", "active": true, "imageUrl": "https://vguard.com/cdn/shop/files/2_812339fd-eeea-4005-afb8-b8fdaf202f06.jpg?v=1723804774&width=1946", "imageSource": "https://vguard.com/products/v-guard-t20-90cm-kitchen-chimney-1300-m-h-suction-capacity-intelligent-auto-clean-filterless-motion-with-touch-control-wall-mounted-chimney-with-elegant-t-shape-glass-design" }]; }
function initial() { return { products: defaultProducts(), sources: [{ id: 'src1', productId: 'ac', shop: 'Điện Máy Xanh', model: 'HSC09TMU', url: 'https://www.dienmayxanh.com/dieu-hoa/funiki-1-hp-hsc09tmu', enabled: false, status: 'Chờ duyệt quyền truy cập' }, { id: 'src2', productId: 'fr', shop: 'MediaMart', model: 'FR-135CD.1', url: 'https://mediamart.vn/tu-lanh/tu-lanh-2-cua-funiki-130-lit-fr-135cd-1', enabled: false, status: 'Chờ duyệt quyền truy cập' }, { id: 'meta-fr', productId: 'fr', shop: 'META.vn', platform: 'Website', model: 'FR-132CI', url: 'https://meta.vn/tu-lanh-funiki-fr-132ci-130-lit-2-cua-p48825', enabled: false, status: 'Chờ xác nhận mã máy và quyền truy cập' }], prices: [], orders: [], vouchers: [], quotes: [], settings: { normal: '11:00', sale: ['08:00', '14:00', '21:00'], double: true, mid: false, end: false, dates: '', region: 'Chưa thiết lập', model: 'gemini-2.5-flash-lite', telegram: false } }; }
function mergePlan(d) {
    var e_1, _a;
    var defaults = defaultProducts(), oldIds = ['robot', 'hob', 'hac'];
    var _loop_1 = function (p) {
        var i = d.products.findIndex(function (x) { return x.id === p.id; });
        if (i < 0)
            d.products.push(p);
        else {
            var o = d.products[i];
            d.products[i] = __assign(__assign(__assign({}, o), p), { model: o.model || p.model, target: o.target || p.target, targetLow: o.targetLow || p.targetLow, imageUrl: o.imageUrl || p.imageUrl, imageSource: o.imageSource || p.imageSource, notes: __spreadArray([], __read(new Set([o.notes, p.notes].filter(Boolean))), false).join(' · ') });
        }
    };
    try {
        for (var defaults_1 = __values(defaults), defaults_1_1 = defaults_1.next(); !defaults_1_1.done; defaults_1_1 = defaults_1.next()) {
            var p = defaults_1_1.value;
            _loop_1(p);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (defaults_1_1 && !defaults_1_1.done && (_a = defaults_1.return)) _a.call(defaults_1);
        }
        finally { if (e_1) throw e_1.error; }
    }
    d.products.forEach(function (p) { if (oldIds.includes(p.id)) {
        p.active = false;
        if (!(p.notes || '').includes('Danh mục V1 lưu lại'))
            p.notes = (p.notes || '') + ' · Danh mục V1 lưu lại, không săn nữa.';
    } });
    return d;
}
function applyPlan() {
    return __awaiter(this, void 0, void 0, function () {
        var _this = this;
        return __generator(this, function (_a) {
            if (!confirm('Cập nhật tên và số lượng theo danh sách V2; giữ giá mục tiêu đã nhập, ảnh, model và lịch sử. 3 mục cũ không còn trong kế hoạch sẽ tạm dừng. Tiếp tục?'))
                return [2];
            act(function () { return __awaiter(_this, void 0, void 0, function () { return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0: return [4, api('applyProductList')];
                    case 1:
                        _a.sent();
                        return [4, load()];
                    case 2:
                        _a.sent();
                        toast('Đã cập nhật danh sách mới');
                        return [2];
                }
            }); }); });
            return [2];
        });
    });
}
function api(name) {
    var args = [];
    for (var _i = 1; _i < arguments.length; _i++) {
        args[_i - 1] = arguments[_i];
    }
    if (cloud) return remoteCall(name, args);
    return Promise.resolve().then(function () { if (name === 'getData')
        return JSON.parse(localStorage.getItem('saleHunter.v1') || 'null') || initial(); if (name === 'applyProductList') {
        D = mergePlan(D);
        localStorage.setItem('saleHunter.v1', JSON.stringify(D));
        return 'Đã cập nhật danh sách';
    } if (name === 'saveRecord') {
        var _a = __read(args, 2), t = _a[0], o_1 = _a[1];
        o_1.id = o_1.id || uid();
        var i = D[t].findIndex(function (x) { return x.id === o_1.id; });
        if (i < 0)
            D[t].push(o_1);
        else
            D[t][i] = o_1;
    }
    else if (name === 'removeRecord') {
        if (args[0] === 'products' && ['prices', 'orders', 'sources', 'quotes'].some(function (t) { return D[t].some(function (x) { return x.productId === args[1]; }); }))
            throw Error('Sản phẩm có dữ liệu liên quan');
        D[args[0]] = D[args[0]].filter(function (x) { return x.id !== args[1]; });
    }
    else if (name === 'saveSettings') {
        var c = __assign({}, args[0]);
        delete c.geminiKey;
        delete c.telegramToken;
        delete c.telegramChat;
        D.settings = c;
    }
    else
        throw Error('Chức năng này cần triển khai bản Google Apps Script.'); localStorage.setItem('saleHunter.v1', JSON.stringify(D)); return 'OK'; });
}
function toast(t) { $('#toast').textContent = t; $('#toast').style.display = 'block'; clearTimeout(toast.timer); toast.timer = setTimeout(function () { return $('#toast').style.display = 'none'; }, 5000); }
function act(fn) {
    return __awaiter(this, void 0, void 0, function () { var e_2; return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                if (busy)
                    return [2];
                busy = true;
                document.body.style.cursor = 'progress';
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, 4, 5]);
                return [4, fn()];
            case 2:
                _a.sent();
                return [3, 5];
            case 3:
                e_2 = _a.sent();
                toast(e_2.message || String(e_2));
                return [3, 5];
            case 4:
                busy = false;
                document.body.style.cursor = '';
                return [7];
            case 5: return [2];
        }
    }); });
}
function load() {
    return __awaiter(this, void 0, void 0, function () { return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4, api('getData')];
            case 1:
                D = _a.sent();
                render();
                return [2];
        }
    }); });
}
function save(t, o) {
    return __awaiter(this, void 0, void 0, function () { return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: if (!o.id) o.id = uid(); return [4, api('saveRecord', t, o)];
            case 1:
                _a.sent();
                $('#dlg').close();
                return [4, load()];
            case 2:
                _a.sent();
                toast('Đã lưu');
                return [2];
        }
    }); });
}
function product(id) { return D.products.find(function (p) { return p.id === id; }) || { name: 'Chưa chọn sản phẩm', qty: 0, target: 0 }; }
function bought(id) { return D.orders.filter(function (o) { return o.productId === id && o.status !== 'cancelled'; }).reduce(function (s, o) { return s + N(o.qty); }, 0); }
function remain(p) { return Math.max(0, N(p.qty) - bought(p.id)); }
function total(o) { return N(o.price) * N(o.qty) + N(o.extra); }
function recent(id, kind, limit, model) {
    if (limit === void 0) { limit = 60; }
    if (model === void 0) { model = ''; }
    return D.prices.filter(function (x) { return x.productId === id && (!kind || x.kind === kind) && (!model || x.model === model) && Date.now() - new Date(x.date).getTime() <= limit * 864e5 && new Date(x.date).getTime() <= Date.now(); }).sort(function (a, b) { return a.date.localeCompare(b.date); });
}
function min(arr) { return arr.length ? Math.min.apply(Math, __spreadArray([], __read(arr.map(function (x) { return N(x.price); })), false)) : null; }
function pname(p) { return E(p.name) + (p.model ? ' <small>' + E(p.model) + '</small>' : ''); }
function link(url, text) {
    if (text === void 0) { text = 'Mở shop'; }
    return /^https:\/\//i.test(url || '') ? "<a href=\"".concat(E(url), "\" target=\"_blank\" rel=\"noopener noreferrer\">").concat(E(text), "</a>") : '';
}
function btn(text, fn, cls) {
    if (cls === void 0) { cls = 'alt'; }
    return "<button class=\"".concat(cls, "\" onclick=\"").concat(fn, "\">").concat(text, "</button>");
}
function arg(s) { return E(JSON.stringify(s)); }
function head(title, desc, action) {
    if (action === void 0) { action = ''; }
    return "<div class=\"row spread sectiontop\"><div><h2>".concat(title, "</h2><div class=\"muted\">").concat(desc, "</div></div>").concat(action, "</div>");
}
function stat(k, v, sub) {
    if (sub === void 0) { sub = ''; }
    return "<div class=\"card\"><small>".concat(k, "</small><div class=\"metric\">").concat(v, "</div><small>").concat(sub, "</small></div>");
}
function table(headers, rows) { return "<div class=\"tablewrap\"><table><thead><tr>".concat(headers.map(function (x) { return '<th>' + x + '</th>'; }).join(''), "</tr></thead><tbody>").concat(rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join(''), "</tbody></table></div>"); }
function setTab(t) { tab = t; render(); }
function render() { if (!D)
    return; if (!D.products.some(function (p) { return p.id === histId; }) && D.products.length)
    histId = D.products[0].id; $('#mode-label').textContent = cloud ? '● Cloud · Google Sheets' : '● Dùng thử cục bộ'; $('#nav').innerHTML = Object.entries(tabs).map(function (_a) {
    var _b = __read(_a, 2), k = _b[0], v = _b[1];
    return "<button class=\"".concat(tab === k ? 'sel' : '', "\" onclick=\"setTab('").concat(k, "')\">").concat(v, "</button>");
}).join(''); $('#main').innerHTML = (!cloud ? '<div class="notice">Bản chạy thử: dữ liệu lưu trên trình duyệt này, chưa đồng bộ hay tự lấy giá. Bấm ⚙ Kết nối để dùng Google Sheets/Drive. Dữ liệu thử không tự chuyển lên cloud.</div>' : '') + ({ dash: dash, hunt: hunt, products: products, capture: capture, sources: sources, history: historyView, voucher: voucher, orders: orders, settings: settings }[tab]()); hydrateThumbs(); }
function dash() { var rent = D.products.filter(function (p) { return p.group === 'rental' && p.active; }), q = rent.reduce(function (s, p) { return s + N(p.qty); }, 0), b = rent.reduce(function (s, p) { return s + Math.min(p.qty, bought(p.id)); }, 0), budget = rent.reduce(function (s, p) { return s + N(p.target) * N(p.qty); }, 0), actual = D.orders.filter(function (o) { return o.status !== 'cancelled'; }).reduce(function (s, o) { return s + total(o); }, 0); return head('Tổng quan', 'Quản lý kế hoạch mua và giá thực trả', btn('+ Ghi deal', 'setTab(\'capture\')', '')) + "<div class=\"grid\">".concat(stat('Tiến độ phòng thuê', b + '/' + q, 'Thiết bị đã đặt mua')).concat(stat('Ngân sách phòng thuê đã có mục tiêu', money(budget), 'Theo ngưỡng tối đa · chưa gồm mục chưa chốt giá')).concat(stat('Đã ghi nhận chi phí', money(actual), 'Cả hai nhóm; chưa tính đơn hủy')).concat(stat('Lịch sử giá', D.prices.length, 'Điểm dữ liệu thực, không tạo dữ liệu giả'), "</div><div class=\"card\" style=\"margin-top:15px\"><h3>\uD83C\uDFE1 Ti\u1EBFn \u0111\u1ED9 15 ph\u00F2ng & thi\u1EBFt b\u1ECB d\u00F9ng chung</h3>").concat(rent.map(function (p) { return "<div class=\"listrow\"><div class=\"row spread\"><div class=\"row mini-product\">".concat(thumb(p), "<b>").concat(pname(p), "</b></div><small>").concat(bought(p.id), "/").concat(p.qty, " \u00B7 ").concat(priceTarget(p), "</small></div><div class=\"bar\"><i style=\"width:").concat(Math.min(100, bought(p.id) / Math.max(1, p.qty) * 100), "%\"></i></div></div>"); }).join(''), "</div><div class=\"card home-summary\"><div class=\"row spread\"><div><h3>\uD83C\uDF37 Nh\u00E0 ri\u00EAng</h3><small>").concat(D.products.filter(function (p) { return p.group === 'home' && p.active; }).reduce(function (s, p) { return s + N(p.qty); }, 0), " thi\u1EBFt b\u1ECB trong k\u1EBF ho\u1EA1ch</small></div>").concat(btn('Xem danh sách', "filter='home';setTab('products')"), "</div></div><div class=\"card\"><h3>Gi\u00E1 m\u1EDBi nh\u1EA5t \u0111\u01B0\u1EE3c ghi nh\u1EADn</h3>").concat(D.prices.length ? table(['Sản phẩm', 'Giá/chiếc', 'Nguồn', 'Thời điểm'], D.prices.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 8).map(function (x) { return [E(product(x.productId).name), money(x.price), E(x.platform) + ' · ' + E(x.kind), datefmt(x.date)]; })) : 'Chưa có dữ liệu giá. Hãy tải ảnh hoặc bật một nguồn website.', "</div>"); }
function rank(p) { var r = recent(p.id, 'checkout'), last = r.at(-1), age = last ? Math.min(15, (Date.now() - new Date(last.date)) / 864e5) : 16; return (p.target ? Math.log10(p.target) * 4 : 0) + Math.min(15, remain(p)) * 1.3 + age + (last && p.target && last.price <= p.target ? 12 : 0); }
function hunt() { var ps = D.products.filter(function (p) { return p.active && remain(p) > 0; }).sort(function (a, b) { return rank(b) - rank(a); }); return head('Săn sale hôm nay', 'Ưu tiên theo giá trị, số lượng thiếu, thời gian chưa kiểm tra và giá gần nhất.') + "<div class=\"card\"><h3>5 \u0111\u1EA7u m\u1EE5c \u01B0u ti\u00EAn</h3>".concat(ps.slice(0, 5).map(function (p, i) { return "<div class=\"listrow\"><div class=\"row spread\"><div class=\"row mini-product\">".concat(thumb(p), "<b>").concat(i + 1, ". ").concat(pname(p), "</b></div><span class=\"tag\">C\u00F2n ").concat(remain(p), "</span></div><small>M\u1EE5c ti\u00EAu: ").concat(p.target ? money(p.target) : 'Chưa đặt', " \u00B7 \u0110\u00E1y checkout 60 ng\u00E0y: ").concat(min(recent(p.id, 'checkout')) === null ? 'Chưa có' : money(min(recent(p.id, 'checkout'))), "</small><div class=\"actions\">").concat(D.sources.filter(function (s) { return s.productId === p.id; }).map(function (s) { return link(s.url, (s.platform || 'Website') + ' · ' + s.shop); }).join(' '), " ").concat(btn('Ghi giá', "dealForm(".concat(arg(p.id), ")")), " ").concat(btn('Lịch sử', "openHistory(".concat(arg(p.id), ")")), "</div></div>"); }).join('') || 'Đã mua đủ hoặc chưa có sản phẩm.', "</div><div class=\"card\"><h3>C\u00E1c m\u1EE5c c\u00F2n l\u1EA1i</h3>").concat(ps.slice(5).map(function (p) { return "<div class=\"listrow row spread\"><span>".concat(pname(p), " \u00B7 c\u00F2n ").concat(remain(p), "</span>").concat(btn('Ghi giá', "dealForm(".concat(arg(p.id), ")")), "</div>"); }).join('') || 'Không có', "</div><div class=\"muted\">X\u1EBFp h\u1EA1ng l\u00E0 quy t\u1EAFc \u01B0u ti\u00EAn, kh\u00F4ng ph\u1EA3i d\u1EF1 b\u00E1o x\u00E1c su\u1EA5t gi\u1EA3m gi\u00E1. C\u00E1c m\u1EE5c \u0111\u00E3 mua \u0111\u1EE7 t\u1EF1 r\u1EDDi danh s\u00E1ch.</div>"); }
function iconFor(p) { if (p.icon)
    return p.icon; var n = (p.name || '').toLowerCase(); return n.includes('tủ lạnh') ? 'fridge' : n.includes('điều hòa') ? 'ac' : n.includes('máy giặt') ? 'washer' : n.includes('hút mùi') ? 'hood' : n.includes('robot') ? 'robot' : n.includes('bếp') ? 'hob' : n.includes('tivi') ? 'tv' : 'box'; }
function art(p) { var shapes = { fridge: '<rect x="54" y="14" width="72" height="110" rx="8" fill="#d6dce7"/><path d="M54 48h72M65 31v11m0 19v20"/><rect x="60" y="17" width="7" height="28" rx="2" fill="#fff" stroke="none"/>', fridge4: '<rect x="42" y="12" width="96" height="115" rx="6" fill="#aeb8d1"/><path d="M90 12v115M42 78h96M84 47v20m12-20v20"/>', ac: '<rect x="19" y="42" width="142" height="45" rx="10" fill="#fff"/><path d="M25 74h130M35 80h110M121 54h24"/><path d="M55 94q-9 13 0 23m35-23q-9 13 0 23m35-23q-9 13 0 23" stroke="#90b9c9"/>', heater: '<rect x="28" y="40" width="124" height="61" rx="25" fill="#fff"/><rect x="42" y="53" width="96" height="34" rx="12" fill="#d6dce7"/><circle cx="90" cy="70" r="10" fill="#fff"/><path d="M70 102v12m40-12v12"/>', hob: '<rect x="40" y="20" width="100" height="105" rx="9" fill="#72778b"/><circle cx="90" cy="61" r="29" fill="#9899a9" stroke="#fff"/><circle cx="90" cy="61" r="20" fill="none" stroke="#fff"/><path d="M57 105h66" stroke="#fff"/>', hood: '<rect x="67" y="16" width="46" height="66" rx="3" fill="#c6ccd9"/><path d="M67 68L25 91h130l-42-23Z" fill="#adb7ca"/><rect x="25" y="91" width="130" height="17" rx="4" fill="#e6eaf3"/><path d="M49 99h18m10 0h18m10 0h18"/>', washer: '<rect x="45" y="14" width="90" height="111" rx="7" fill="#d7dce7"/><path d="M45 39h90"/><circle cx="90" cy="82" r="31" fill="#9cb4ce"/><circle cx="90" cy="82" r="22" fill="#e9f3fa"/><circle cx="85" cy="27" r="6" fill="#fff"/><path d="M110 27h14"/>', robot: '<rect x="72" y="14" width="64" height="96" rx="9" fill="#d9dbe7"/><path d="M72 45h64M82 78h44"/><ellipse cx="63" cy="101" rx="43" ry="22" fill="#b3bad0"/><ellipse cx="63" cy="92" rx="43" ry="21" fill="#fdfdff"/><circle cx="66" cy="84" r="8" fill="#d6dce7"/>', dish: '<rect x="42" y="15" width="96" height="111" rx="5" fill="#d5dbe6"/><path d="M42 37h96M58 44h64"/><path d="M50 28h16m42 0h20"/>', oven: '<rect x="37" y="27" width="106" height="91" rx="10" fill="#c7cddf"/><rect x="48" y="55" width="84" height="48" rx="6" fill="#8e9db9"/><path d="M55 62h70M55 94h70" stroke="#fff"/><circle cx="90" cy="41" r="8" fill="#fff"/>', water: '<rect x="58" y="14" width="64" height="112" rx="7" fill="#d6dce8"/><rect x="66" y="23" width="48" height="48" rx="4" fill="#a3b7cb"/><path d="M80 41h21v12M58 79h64"/><path d="M101 55q-7 10 0 10q7 0 0-10" fill="#8bbad1"/>', micro: '<rect x="20" y="37" width="140" height="73" rx="7" fill="#c8cdda"/><rect x="30" y="47" width="94" height="53" rx="5" fill="#8b97ad"/><circle cx="141" cy="62" r="7" fill="#fff"/><circle cx="141" cy="86" r="7" fill="#fff"/>', tv: '<rect x="16" y="25" width="148" height="87" rx="5" fill="#808ba7"/><rect x="22" y="31" width="136" height="75" rx="2" fill="#e6d2ef"/><path d="M23 92l43-37 27 27 21-18 43 42" fill="#b1cfe4" stroke="none"/><path d="M42 112l-9 11m105-11 9 11"/>', box: '<rect x="45" y="35" width="90" height="82" rx="8" fill="#ead5ee"/><path d="M45 57h90M90 35v82"/><path d="M90 35q-30-35-35-10q0 10 35 10q30-35 35-10q0 10-35 10" fill="#f7c3da"/>' }; return "<svg viewBox=\"0 0 180 140\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\"><ellipse cx=\"90\" cy=\"127\" rx=\"65\" ry=\"7\" fill=\"#b1a1b7\" opacity=\".15\"/><g stroke=\"#737b91\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">".concat(shapes[iconFor(p)] || shapes.box, "</g></svg>"); }
function thumb(p) { var url = String(p.imageUrl || ''); if (/^drive:[A-Za-z0-9_-]+$/.test(url)) return '<div class="product-photo"><div class="fallback-art">'+art(p)+'</div><img hidden class="drive-thumb" data-drive="'+E(url.slice(6))+'" alt="Ảnh sản phẩm"><span class="photo-label">Ảnh riêng trên Drive</span></div>'; var valid = /^https:\/\//i.test(url) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url); return "<div class=\"product-photo\"><div class=\"fallback-art\">".concat(art(p), "</div>").concat(valid ? "<img loading=\"lazy\" referrerpolicy=\"no-referrer\" src=\"".concat(E(url), "\" alt=\"\u1EA2nh tham kh\u1EA3o ").concat(E(p.name), "\" onerror=\"this.hidden=true;this.parentNode.classList.add('photo-failed')\">") : '', "<span class=\"photo-label\">").concat(valid ? 'Ảnh tham khảo' : 'Hình minh họa', "</span></div>"); }
function priceTarget(p) { return p.target ? (p.targetLow && p.targetLow < p.target ? money(p.targetLow) + ' – ' + money(p.target) : money(p.target)) : 'Chưa chốt giá'; }
function chooseProductPhoto(el) { var f = el.files[0]; if (!f)
    return; if (!/^image\/(jpeg|png|webp)$/.test(f.type)) {
    toast('Chọn ảnh JPG, PNG hoặc WebP');
    return;
} var img = new Image(), u = URL.createObjectURL(f); img.onload = function () { try {
    var c = document.createElement('canvas'), s = Math.min(1, 240 / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * s));
    c.height = Math.max(1, Math.round(img.height * s));
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    var v = c.toDataURL('image/jpeg', .65);
    if (v.length > 35000)
        v = c.toDataURL('image/jpeg', .35);
    if (v.length > 35000)
        throw Error('Ảnh còn quá lớn, hãy cắt nhỏ hơn');
    $('#form input[name=imageUrl]').value = v;
    $('#form input[name=imageSource]').value = '';
    toast('Đã chọn ảnh, bấm Lưu để đồng bộ');
}
catch (e) {
    toast(e.message);
}
finally {
    URL.revokeObjectURL(u);
} }; img.onerror = function () { URL.revokeObjectURL(u); toast('Không đọc được ảnh'); }; img.src = u; }
function products() { var ps = D.products.filter(function (p) { return (filter === 'all' || p.group === filter) && p.name.toLowerCase().includes(search.toLowerCase()); }); var groups = [['rental', '🏡 Phòng cho thuê', 'Đầu tư gọn gàng · 15 phòng + thiết bị dùng chung'], ['home', '🌷 Nhà riêng', 'Chọn đồ thật thích cho tổ ấm'], ['other', '🎁 Mua sắm khác', 'Những món đồ bạn muốn săn thêm']]; return head('Danh sách mua sắm', 'Mỗi món đồ, một bước gần hơn đến căn nhà mơ ước.', btn('+ Thêm sản phẩm', 'productForm()', '')) + "<div class=\"card filterbar\"><div class=\"row\"><select style=\"max-width:180px\" onchange=\"filter=this.value;render()\">".concat(opts([['all', 'Tất cả'], ['rental', 'Phòng thuê'], ['home', 'Nhà riêng'], ['other', 'Mua sắm khác']], filter), "</select><input placeholder=\"\uD83D\uDD0E T\u00ECm s\u1EA3n ph\u1EA9m\" style=\"max-width:300px\" value=\"").concat(E(search), "\" onchange=\"search=this.value;render()\"></div></div>").concat(groups.map(function (_a) {
    var _b = __read(_a, 3), g = _b[0], title = _b[1], sub = _b[2];
    var list = ps.filter(function (p) { return p.group === g; });
    return list.length ? "<section class=\"group-block ".concat(g, "\"><div class=\"row spread group-heading\"><div><h3>").concat(title, "</h3><small>").concat(sub, "</small></div><span class=\"tag\">").concat(list.length, " \u0111\u1EA7u m\u1EE5c \u00B7 ").concat(list.filter(function (p) { return p.active; }).reduce(function (s, p) { return s + N(p.qty); }, 0), " chi\u1EBFc \u0111ang theo d\u00F5i</span></div><div class=\"product-grid\">").concat(list.map(function (p) { return "<article class=\"product-tile ".concat(g, " ").concat(p.active ? '' : 'inactive', "\">").concat(thumb(p), "<div class=\"product-body\"><div class=\"row spread\"><span class=\"tag\">").concat(p.active ? 'Đang săn' : 'Tạm dừng', "</span><small>").concat(bought(p.id), "/").concat(p.qty, " \u0111\u00E3 mua</small></div><h3>").concat(pname(p), "</h3><small>Gi\u00E1 m\u1EE5c ti\u00EAu / chi\u1EBFc</small><div class=\"target-price\">").concat(priceTarget(p), "</div><div class=\"bar\"><i style=\"width:").concat(Math.min(100, bought(p.id) / Math.max(1, p.qty) * 100), "%\"></i></div><p class=\"product-note\">").concat(E(p.notes || 'Chưa có ghi chú'), "</p>").concat(p.imageSource ? "<small>".concat(link(p.imageSource, 'Nguồn ảnh tham khảo'), "</small>") : '', "<div class=\"actions\">").concat(btn('＋ Ghi deal', "dealForm(".concat(arg(p.id), ")"), '')).concat(btn('Sửa', "productForm(".concat(arg(p.id), ")"))).concat(btn('Thêm nguồn', "sourceForm(null,".concat(arg(p.id), ")"))).concat(btn('Đã mua', "orderForm(null,".concat(arg(p.id), ")"))).concat(btn('Lịch sử', "openHistory(".concat(arg(p.id), ")")), "</div></div></article>"); }).join(''), "</div></section>") : '';
}).join('') || '<div class="card">Không tìm thấy món đồ nào.</div>'); }
function opts(a, v) { return a.map(function (_a) {
    var _b = __read(_a, 2), k = _b[0], n = _b[1];
    return "<option value=\"".concat(E(k), "\" ").concat(String(k) === String(v) ? 'selected' : '', ">").concat(E(n), "</option>");
}).join(''); }
function plist(v) { return opts(D.products.map(function (p) { return [p.id, p.name]; }), v); }
function field(n, label, v, type, extra) {
    if (v === void 0) { v = ''; }
    if (type === void 0) { type = 'text'; }
    if (extra === void 0) { extra = ''; }
    return "<label>".concat(label, "<input name=\"").concat(n, "\" type=\"").concat(type, "\" value=\"").concat(E(v !== null && v !== void 0 ? v : ''), "\" ").concat(extra, "></label>");
}
function sel(n, label, a, v) { return "<label>".concat(label, "<select name=\"").concat(n, "\">").concat(opts(a, v), "</select></label>"); }
function check(n, label, v) { return "<label class=\"check\"><input type=\"checkbox\" name=\"".concat(n, "\" ").concat(v ? 'checked' : '', ">").concat(label, "</label>"); }
function note(n, label, v) {
    if (v === void 0) { v = ''; }
    return "<label>".concat(label, "<textarea name=\"").concat(n, "\">").concat(E(v), "</textarea></label>");
}
function modal(title, body, onSave, del) { $('#dlg').innerHTML = "<div class=\"row spread\"><h3>".concat(title, "</h3>").concat(btn('Đóng', "document.querySelector('#dlg').close()"), "</div><form id=\"form\">").concat(body, "<div class=\"actions\"><button type=\"submit\">L\u01B0u</button>").concat(del ? '<button type="button" class="danger" id="del">Xóa</button>' : '', "</div></form>"); $('#form').onsubmit = function (e) { e.preventDefault(); var o = Object.fromEntries(new FormData(e.target)); e.target.querySelectorAll('input[type=checkbox]').forEach(function (x) { return o[x.name] = x.checked; }); act(function () { return onSave(o); }); }; if (del)
    $('#del').onclick = function () { if (confirm('Xóa bản ghi này?'))
        act(del); }; $('#dlg').showModal(); }
function delrec(t, id) {
    var _this = this;
    return function () { return __awaiter(_this, void 0, void 0, function () { return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4, api('removeRecord', t, id)];
            case 1:
                _a.sent();
                $('#dlg').close();
                return [4, load()];
            case 2:
                _a.sent();
                return [2];
        }
    }); }); };
}
function productForm(id) { var p = id ? product(id) : { group: 'rental', qty: 1, active: true }; modal('Sản phẩm', "<div class=\"formgrid\">".concat(field('name', 'Tên sản phẩm', p.name, 'text', 'required')).concat(sel('group', 'Nhóm', [['rental', 'Phòng thuê'], ['home', 'Nhà riêng'], ['other', 'Mua sắm khác']], p.group)).concat(field('model', 'Mã model (nếu đã chốt)', p.model)).concat(field('qty', 'Số lượng cần', p.qty, 'number', 'min="1" required')).concat(field('targetLow', 'Giá mục tiêu thấp (đ, tùy chọn)', p.targetLow || 0, 'number', 'min="0"')).concat(field('target', 'Giá mục tiêu tối đa/chiếc (đ)', p.target || 0, 'number', 'min="0"')).concat(check('active', 'Đang theo dõi', p.active), "</div>").concat(note('notes', 'Ghi chú', p.notes)).concat(field('imageUrl', 'Link ảnh HTTPS (hoặc ảnh đã chọn)', p.imageUrl)).concat(field('imageSource', 'Link nguồn ảnh tham khảo', p.imageSource), "<label>Ho\u1EB7c t\u1EA3i \u1EA3nh s\u1EA3n ph\u1EA9m t\u1EEB thi\u1EBFt b\u1ECB<input type=\"file\" accept=\"image/jpeg,image/png,image/webp\" onchange=\"chooseProductPhoto(this)\"><small>\u1EA2nh thu nh\u1ECF s\u1EBD l\u01B0u c\u00F9ng s\u1EA3n ph\u1EA9m v\u00E0 \u0111\u1ED3ng b\u1ED9 qua cloud.</small></label>"), function (o) { if (N(o.targetLow) > N(o.target))
    throw Error('Giá thấp không được lớn hơn giá tối đa'); return save('products', __assign(__assign(__assign({}, p), o), { qty: N(o.qty), target: N(o.target), targetLow: N(o.targetLow) })); }, id ? delrec('products', id) : null); }
function sources() { return head('Nguồn giá & gian hàng', 'Chỉ bật nguồn đã được phép truy cập tự động, mã model chính xác. Giá công khai không phải giá checkout.', btn('+ Thêm link', 'sourceForm()', '')) + "<div class=\"card\"><div class=\"row spread\"><b>Tr\u1EA1ng th\u00E1i ngu\u1ED3n</b>".concat(btn('Cập nhật tối đa 12 nguồn', "refresh()", ''), "</div><p class=\"muted\">L\u1ECBch t\u1EF1 \u0111\u1ED9ng ki\u1EC3m tra theo t\u1EEBng l\u00F4. N\u1EBFu kh\u00F4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c gi\u00E1 c\u1EA5u tr\u00FAc, h\u1EC7 th\u1ED1ng b\u00E1o l\u1ED7i, kh\u00F4ng ghi gi\u00E1 suy \u0111o\u00E1n.</p>").concat(D.sources.map(function (s) { return "<div class=\"listrow\"><div class=\"row spread\"><b>".concat(E(s.platform || 'Website'), " \u00B7 ").concat(E(s.shop), " \u00B7 ").concat(E(s.model || 'Chưa chốt model'), "</b><span class=\"tag\">").concat(s.enabled ? 'Đang bật' : 'Tắt', "</span></div><small>").concat(E(product(s.productId).name), " \u00B7 ").concat(E(s.region || 'Khu vực chưa đặt'), " \u00B7 ").concat(link(s.url), "</small><p>").concat(s.lastPrice ? money(s.lastPrice) + ' · ' : '').concat(E(s.status || 'Chưa kiểm tra'), "</p><small>Ki\u1EC3m tra: ").concat(datefmt(s.checked), " \u00B7 Th\u00E0nh c\u00F4ng: ").concat(datefmt(s.lastSuccess), "</small><div class=\"actions\">").concat(btn('Sửa', "sourceForm(".concat(arg(s.id), ")"))).concat((s.enabled ? btn('Kiểm tra nguồn', "refresh(".concat(arg(s.id), ")")) : ''), "</div></div>"); }).join('') || 'Chưa có nguồn', "</div>"); }
function sourceForm(id, pid) { var _a; var s = D.sources.find(function (x) { return x.id === id; }) || { productId: pid || ((_a = D.products[0]) === null || _a === void 0 ? void 0 : _a.id), enabled: false, platform: 'Website' }; modal('Nguồn theo dõi', "<label>S\u1EA3n ph\u1EA9m<select name=\"productId\">".concat(plist(s.productId), "</select></label><div class=\"formgrid\">").concat(field('shop', 'Tên cửa hàng', s.shop, 'text', 'required')).concat(sel('platform', 'Nền tảng', ['Website', 'Shopee', 'Lazada', 'TikTok Shop', 'Khác'].map(function (x) { return [x, x]; }), s.platform || 'Website')).concat(field('model', 'Mã model (bắt buộc nếu tự động)', s.model)).concat(field('region', 'Khu vực áp dụng giá', s.region)).concat(field('url', 'Link trang sản phẩm', s.url, 'url', 'required'), "</div>").concat(check('approved', 'Tôi đã kiểm tra điều khoản và nguồn cho phép truy cập tự động', s.approved)).concat(check('enabled', 'Bật cập nhật giá định kỳ (website điện máy)', s.enabled), "<small>Link Shopee/Lazada/TikTok c\u00F3 th\u1EC3 l\u01B0u \u0111\u1EC3 m\u1EDF th\u1EE7 c\u00F4ng, kh\u00F4ng b\u1EADt t\u1EF1 \u0111\u1ED9ng. Ngu\u1ED3n t\u1EF1 \u0111\u1ED9ng ch\u1EC9 d\u00F9ng URL s\u1EA3n ph\u1EA9m c\u1EE7a t\u00EAn mi\u1EC1n \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3: META.vn, \u0110i\u1EC7n M\u00E1y Xanh, MediaMart, Pico, Nguy\u1EC5n Kim, HC, \u0110i\u1EC7n M\u00E1y Ch\u1EE3 L\u1EDBn, Thi\u00EAn Ph\u00FA v\u00E0 m\u1ED9t s\u1ED1 h\u00E3ng.</small>"), function (o) { if (o.enabled && (!o.approved || !o.model || o.platform !== 'Website'))
    throw Error('Chỉ bật tự động cho website được phép và có mã model chính xác'); return save('sources', __assign(__assign({}, s), o)); }, id ? delrec('sources', id) : null); }
function refresh(id) {
    var _this = this;
    act(function () { return __awaiter(_this, void 0, void 0, function () { var r; return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                toast('Đang đọc giá…');
                return [4, api.apply(void 0, __spreadArray([id ? 'refreshSource' : 'refreshPrices'], __read((id ? [id] : [])), false))];
            case 1:
                r = _a.sent();
                return [4, load()];
            case 2:
                _a.sent();
                toast(r.message);
                return [2];
        }
    }); }); });
}
function dealForm(pid, x, files) {
    var _this = this;
    if (x === void 0) { x = {}; }
    if (files === void 0) { files = []; }
    var d = __assign({ kind: 'checkout', qty: 1, platform: 'Khác' }, x);
    modal('Xác nhận giá ghi nhận', "<label>S\u1EA3n ph\u1EA9m<select name=\"productId\" required><option value=\"\">\u2014 Ch\u1ECDn s\u1EA3n ph\u1EA9m \u2014</option>".concat(plist(pid || d.productId || ''), "</select></label><div class=\"formgrid\">").concat(field('model', 'Mã model chính xác', d.model || product(pid).model)).concat(field('shop', 'Gian hàng', d.shop)).concat(sel('platform', 'Nền tảng', ['Shopee', 'TikTok Shop', 'Lazada', 'Website', 'Cộng đồng', 'Khác'].map(function (x) { return [x, x]; }), d.platform)).concat(sel('kind', 'Loại giá', [['checkout', 'Thanh toán (đã kiểm tra)'], ['public', 'Giá công khai'], ['community', 'Deal cộng đồng chưa xác minh']], d.kind)).concat(field('listedPrice', 'Giá trước voucher/chiếc', d.listedPrice, 'number', 'min="0"')).concat(field('shopVoucher', 'Voucher shop (tổng)', d.shopVoucher, 'number', 'min="0"')).concat(field('platformVoucher', 'Voucher sàn (tổng)', d.platformVoucher, 'number', 'min="0"')).concat(field('shipping', 'Phí giao hàng (tổng)', d.shipping, 'number', 'min="0"')).concat(field('installation', 'Phí lắp đặt ngoài checkout (tổng)', d.installation, 'number', 'min="0"')).concat(field('total', 'Tổng giá trên ảnh/đơn (đ)', d.total, 'number', 'min="1" required')).concat(field('qty', 'Số chiếc cùng model', d.qty, 'number', 'min="1" required')).concat(field('region', 'Khu vực', d.region || D.settings.region)).concat(field('url', 'Link sản phẩm', d.url, 'url'), "</div>").concat(note('notes', 'Ghi chú / thông tin còn thiếu', d.notes)).concat(evidence(d.images)).concat(files.length && cloud ? check('keep', 'Lưu ảnh đã che thông tin cá nhân vào Drive riêng', true) : '', "<div id=\"dealrating\" class=\"notice\">Nh\u1EADp t\u1ED5ng gi\u00E1 \u0111\u1EC3 so s\u00E1nh v\u1EDBi m\u1EE5c ti\u00EAu v\u00E0 l\u1ECBch s\u1EED.</div><small>Ki\u1EC3m tra l\u1EA1i t\u1EA5t c\u1EA3 tr\u01B0\u1EDDng. Gi\u00E1/chi\u1EBFc = t\u1ED5ng gi\u00E1 \u0111\u00E3 x\u00E1c nh\u1EADn / s\u1ED1 chi\u1EBFc. Ph\u00ED l\u1EAFp \u0111\u1EB7t ngo\u00E0i checkout l\u01B0u ri\u00EAng. Kh\u00F4ng d\u00F9ng t\u1ED5ng gi\u1ECF h\u00E0ng nhi\u1EC1u model.</small>"), function (o) { return __awaiter(_this, void 0, void 0, function () { var urls, _a; return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                if (!o.productId || !N(o.total) || !N(o.qty))
                    throw Error('Thiếu sản phẩm, tổng tiền hoặc số lượng');
                if (!(o.keep && files.length)) return [3, 2];
                return [4, api('storeImages', files)];
            case 1:
                _a = _b.sent();
                return [3, 3];
            case 2:
                _a = [];
                _b.label = 3;
            case 3:
                urls = _a;
                delete o.keep;
                return [4, save('prices', __assign(__assign(__assign({}, d), o), { id: d.id || undefined, qty: N(o.qty), price: Math.round(N(o.total) / N(o.qty)), date: d.date || new Date().toISOString(), images: urls.length ? urls : d.images || [] }))];
            case 4:
                _b.sent();
                images = [];
                pendingText = '';
                render();
                return [2];
        }
    }); }); }, d.id ? delrec('prices', d.id) : null);
    var f = $('#form');
    function rate() { var o = Object.fromEntries(new FormData(f)), p = product(o.productId), price = N(o.total) / N(o.qty); var rs = o.model ? recent(o.productId, o.kind, 60, o.model) : []; var floor = min(rs.filter(function (r) { return r.id !== d.id; })); $('#dealrating').textContent = !price ? 'Nhập tổng giá để so sánh.' : "".concat(money(Math.round(price)), "/chi\u1EBFc \u00B7 ").concat(p.target ? (price <= p.target ? 'Đạt mục tiêu' : 'Cao hơn mục tiêu') : 'Chưa đặt mục tiêu', " \u00B7 ").concat(floor === null ? 'Chưa đủ lịch sử cùng model' : price < floor ? 'Thấp hơn đáy quan sát 60 ngày' : price <= floor * 1.03 ? 'Gần đáy 60 ngày' : 'Đáy 60 ngày: ' + money(floor), ". Ki\u1EC3m tra ph\u00ED v\u00E0 b\u1EA3o h\u00E0nh."); }
    f.addEventListener('input', rate);
    rate();
}
function capture() { return head('Đọc ảnh deal', 'Tải tối đa 4 ảnh cùng một deal. Không gửi ảnh chứa địa chỉ, số điện thoại hoặc thông tin thanh toán.') + "<div class=\"card\"><div class=\"bigupload\"><label>Ch\u1ECDn \u1EA3nh (ho\u1EB7c Ctrl+V tr\u00EAn m\u00E1y t\u00EDnh)<input type=\"file\" accept=\"image/*\" multiple onchange=\"addImages(this.files)\"></label><div id=\"previews\" class=\"row\" style=\"margin-top:12px\">".concat(images.map(function (im, i) { return "<div><img class=\"imgprev\" src=\"data:".concat(im.mime, ";base64,").concat(im.data, "\"><br>").concat(btn('Bỏ', "images.splice(".concat(i, ",1);render()")), "</div>"); }).join(''), "</div></div><p id=\"ocrstatus\" class=\"muted\"></p><div class=\"actions\">").concat(btn('Đọc ảnh miễn phí (OCR)', 'ocrRead()', '')).concat(btn('Gemini (nếu đã có key miễn phí)', 'aiRead()')).concat(btn('Nhập giá thủ công', 'dealForm(null,{},images.slice())'), "</div><p class=\"muted\">OCR ch\u1EA1y tr\u00EAn thi\u1EBFt b\u1ECB, t\u1EA3i th\u01B0 vi\u1EC7n v\u00E0 m\u00F4 h\u00ECnh ti\u1EBFng Vi\u1EC7t t\u1EEB CDN \u1EDF l\u1EA7n \u0111\u1EA7u. Gemini ch\u1EC9 g\u1ECDi khi b\u1EA1n b\u1EA5m n\u00FAt ri\u00EAng. C\u1EA3 hai \u0111\u1EC1u c\u1EA7n b\u1EA1n ki\u1EC3m tra l\u1EA1i gi\u00E1 tr\u01B0\u1EDBc khi l\u01B0u.</p>").concat(pendingText ? "<label>V\u0103n b\u1EA3n OCR (\u0111\u1EC3 \u0111\u1ED1i chi\u1EBFu)<textarea readonly>".concat(E(pendingText), "</textarea></label>") : '', "</div>"); }
function addImages(fs) {
    return __awaiter(this, void 0, void 0, function () {
        var _this = this;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4, act(function () { return __awaiter(_this, void 0, void 0, function () {
                        var _loop_2, _a, _b, f, e_3_1;
                        var e_3, _c;
                        return __generator(this, function (_d) {
                            switch (_d.label) {
                                case 0:
                                    _loop_2 = function (f) {
                                        var im, url, c, scale;
                                        return __generator(this, function (_e) {
                                            switch (_e.label) {
                                                case 0:
                                                    if (!f.type.startsWith('image/'))
                                                        return [2, "continue"];
                                                    im = new Image(), url = URL.createObjectURL(f);
                                                    _e.label = 1;
                                                case 1:
                                                    _e.trys.push([1, , 3, 4]);
                                                    return [4, new Promise(function (ok, no) { im.onload = ok; im.onerror = no; im.src = url; })];
                                                case 2:
                                                    _e.sent();
                                                    c = document.createElement('canvas'), scale = Math.min(1, 1800 / Math.max(im.width, im.height));
                                                    c.width = Math.round(im.width * scale);
                                                    c.height = Math.round(im.height * scale);
                                                    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                                                    images.push({ mime: 'image/jpeg', data: c.toDataURL('image/jpeg', .85).split(',')[1] });
                                                    return [3, 4];
                                                case 3:
                                                    URL.revokeObjectURL(url);
                                                    return [7];
                                                case 4: return [2];
                                            }
                                        });
                                    };
                                    _d.label = 1;
                                case 1:
                                    _d.trys.push([1, 6, 7, 8]);
                                    _a = __values(__spreadArray([], __read(fs), false).slice(0, 4 - images.length)), _b = _a.next();
                                    _d.label = 2;
                                case 2:
                                    if (!!_b.done) return [3, 5];
                                    f = _b.value;
                                    return [5, _loop_2(f)];
                                case 3:
                                    _d.sent();
                                    _d.label = 4;
                                case 4:
                                    _b = _a.next();
                                    return [3, 2];
                                case 5: return [3, 8];
                                case 6:
                                    e_3_1 = _d.sent();
                                    e_3 = { error: e_3_1 };
                                    return [3, 8];
                                case 7:
                                    try {
                                        if (_b && !_b.done && (_c = _a.return)) _c.call(_a);
                                    }
                                    finally { if (e_3) throw e_3.error; }
                                    return [7];
                                case 8:
                                    render();
                                    return [2];
                            }
                        });
                    }); })];
                case 1:
                    _a.sent();
                    return [2];
            }
        });
    });
}
document.addEventListener('paste', function (e) { var _a, _b; if (tab === 'capture' && ((_b = (_a = e.clipboardData) === null || _a === void 0 ? void 0 : _a.files) === null || _b === void 0 ? void 0 : _b.length))
    addImages(e.clipboardData.files); });
function ocrDraft(text) {
    var e_4, _a, e_5, _b;
    var lines = text.split('\n'), vals = [];
    try {
        for (var lines_1 = __values(lines), lines_1_1 = lines_1.next(); !lines_1_1.done; lines_1_1 = lines_1.next()) {
            var l = lines_1_1.value;
            var m = l.match(/\d{1,3}(?:[.,\s]\d{3})+(?:\s*[đ₫])?/g) || [];
            try {
                for (var m_1 = (e_5 = void 0, __values(m)), m_1_1 = m_1.next(); !m_1_1.done; m_1_1 = m_1.next()) {
                    var a = m_1_1.value;
                    var v = N(a.replace(/[^0-9]/g, ''));
                    if (v >= 1000)
                        vals.push({ l: l, v: v });
                }
            }
            catch (e_5_1) { e_5 = { error: e_5_1 }; }
            finally {
                try {
                    if (m_1_1 && !m_1_1.done && (_b = m_1.return)) _b.call(m_1);
                }
                finally { if (e_5) throw e_5.error; }
            }
        }
    }
    catch (e_4_1) { e_4 = { error: e_4_1 }; }
    finally {
        try {
            if (lines_1_1 && !lines_1_1.done && (_a = lines_1.return)) _a.call(lines_1);
        }
        finally { if (e_4) throw e_4.error; }
    }
    var exact = vals.filter(function (x) { return /tổng thanh toán|tổng cộng|total|thanh toán/i.test(x.l); });
    var p = D.products.find(function (p) { return p.model && text.toLowerCase().includes(p.model.toLowerCase()); });
    return { productId: p === null || p === void 0 ? void 0 : p.id, model: p === null || p === void 0 ? void 0 : p.model, platform: /tiktok/i.test(text) ? 'TikTok Shop' : /lazada/i.test(text) ? 'Lazada' : /shopee/i.test(text) ? 'Shopee' : 'Khác', kind: exact.length === 1 ? 'checkout' : 'public', total: exact.length === 1 ? exact[0].v : '', notes: 'OCR: kiểm tra lại. Các số đọc được: ' + __spreadArray([], __read(new Set(vals.map(function (x) { return x.v; }))), false).map(money).join(', ') };
}
function ocrRead() {
    var _this = this;
    act(function () { return __awaiter(_this, void 0, void 0, function () {
        var w, text, images_1, images_1_1, im, r, e_6_1;
        var e_6, _a;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    if (!images.length)
                        throw Error('Chọn ảnh trước');
                    if (!!window.Tesseract) return [3, 2];
                    $('#ocrstatus').textContent = 'Đang tải OCR…';
                    return [4, new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@6/dist/tesseract.min.js'; s.onload = ok; s.onerror = function () { return no(Error('Không tải được OCR. Dùng nhập tay.')); }; document.head.appendChild(s); })];
                case 1:
                    _b.sent();
                    _b.label = 2;
                case 2: return [4, Tesseract.createWorker('vie+eng', 1, { logger: function (m) { var el = $('#ocrstatus'); if (el)
                            el.textContent = m.status + ' ' + Math.round((m.progress || 0) * 100) + '%'; } })];
                case 3:
                    w = _b.sent();
                    _b.label = 4;
                case 4:
                    _b.trys.push([4, , 13, 15]);
                    text = '';
                    _b.label = 5;
                case 5:
                    _b.trys.push([5, 10, 11, 12]);
                    images_1 = __values(images), images_1_1 = images_1.next();
                    _b.label = 6;
                case 6:
                    if (!!images_1_1.done) return [3, 9];
                    im = images_1_1.value;
                    return [4, w.recognize('data:' + im.mime + ';base64,' + im.data)];
                case 7:
                    r = _b.sent();
                    text += r.data.text + '\n';
                    _b.label = 8;
                case 8:
                    images_1_1 = images_1.next();
                    return [3, 6];
                case 9: return [3, 12];
                case 10:
                    e_6_1 = _b.sent();
                    e_6 = { error: e_6_1 };
                    return [3, 12];
                case 11:
                    try {
                        if (images_1_1 && !images_1_1.done && (_a = images_1.return)) _a.call(images_1);
                    }
                    finally { if (e_6) throw e_6.error; }
                    return [7];
                case 12:
                    pendingText = text;
                    render();
                    dealForm(null, ocrDraft(text), images.slice());
                    return [3, 15];
                case 13: return [4, w.terminate()];
                case 14:
                    _b.sent();
                    return [7];
                case 15: return [2];
            }
        });
    }); });
}
function aiRead() {
    var _this = this;
    act(function () { return __awaiter(_this, void 0, void 0, function () { var r, p; return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                if (!images.length)
                    throw Error('Chọn ảnh trước');
                if (!cloud || !D.hasGemini)
                    throw Error('Chưa cài Gemini API miễn phí. Dùng OCR.');
                if (!confirm('Gửi ảnh đã che thông tin cá nhân tới Gemini? Hạn mức miễn phí có thể dùng dữ liệu để cải thiện dịch vụ.'))
                    return [2];
                toast('Đang phân tích ảnh…');
                return [4, api('analyzeImages', images)];
            case 1:
                r = _a.sent();
                p = D.products.find(function (p) { return p.model && r.model && p.model.toLowerCase() === String(r.model).toLowerCase(); });
                dealForm(p === null || p === void 0 ? void 0 : p.id, __assign(__assign({}, r), { platform: ['Shopee', 'Lazada', 'TikTok Shop', 'Website', 'Cộng đồng', 'Khác'].includes(r.platform) ? r.platform : 'Khác', kind: r.kind === 'checkout' && r.total ? 'checkout' : 'public', notes: (r.name || '') + ' · ' + (r.notes || '') }), images.slice());
                return [2];
        }
    }); }); });
}
function openHistory(id) { histId = id; modelFilter = ''; setTab('history'); }
function historyView() { var _a; if (!D.products.some(function (p) { return p.id === histId; }))
    histId = (_a = D.products[0]) === null || _a === void 0 ? void 0 : _a.id; var p = product(histId), rs = recent(histId, kindFilter, days, modelFilter).filter(function (x) { return !platformFilter || x.platform === platformFilter; }), models = __spreadArray([], __read(new Set(D.prices.filter(function (x) { return x.productId === histId; }).map(function (x) { return x.model; }).filter(Boolean))), false), vals = rs.map(function (x) { return x.price; }).sort(function (a, b) { return a - b; }), mid = vals.length ? vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2 : null; var hit = rs.filter(function (x) { return p.target && x.price <= p.target; }), hitDays = __spreadArray([], __read(new Set(hit.map(function (x) { return new Date(x.date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }); }))), false).sort(); var gap = hitDays.length > 1 ? (new Date(hitDays.at(-1)) - new Date(hitDays[0])) / 864e5 / (hitDays.length - 1) : null; return head('Lịch sử giá', 'Chỉ tính dữ liệu đã ghi nhận; không suy ra xác suất từ dữ liệu thiếu.', btn('+ Ghi giá', "dealForm(".concat(arg(histId), ")"), '')) + "<div class=\"card\"><div class=\"formgrid\"><label>S\u1EA3n ph\u1EA9m<select onchange=\"histId=this.value;modelFilter='';render()\">".concat(plist(histId), "</select></label><label>Lo\u1EA1i gi\u00E1<select onchange=\"kindFilter=this.value;render()\">").concat(opts([['checkout', 'Thanh toán'], ['public', 'Giá công khai'], ['community', 'Deal cộng đồng']], kindFilter), "</select></label><label>N\u1EC1n t\u1EA3ng<select onchange=\"platformFilter=this.value;render()\">").concat(opts(__spreadArray([['', 'Tất cả']], __read(['Shopee', 'Lazada', 'TikTok Shop', 'Website', 'Cộng đồng', 'Khác'].map(function (x) { return [x, x]; })), false), platformFilter), "</select></label><label>Kho\u1EA3ng th\u1EDDi gian<select onchange=\"days=Number(this.value);render()\">").concat(opts([7, 30, 60, 90, 180, 365].map(function (x) { return [x, x + ' ngày']; }), days), "</select></label><label>Model<select onchange=\"modelFilter=this.value;render()\">").concat(opts(__spreadArray([['', 'Tất cả (có thể khác model)']], __read(models.map(function (m) { return [m, m]; })), false), modelFilter), "</select></label></div></div><div class=\"grid\">").concat(stat('Thấp nhất', vals.length ? money(vals[0]) : '—', rs.length + ' lần ghi nhận')).concat(stat('Trung vị', mid === null ? '—' : money(mid), 'Giá quan sát, không phải giá thị trường')).concat(stat('Ngày đạt mục tiêu', hitDays.length, 'Khoảng cách quan sát: ' + (gap === null ? '—' : gap.toFixed(1) + ' ngày'))).concat(stat('Giá mục tiêu', p.target ? money(p.target) : '—', 'Có thể sửa trong danh mục'), "</div><div class=\"card\" style=\"margin-top:15px\"><h3>Gi\u00E1 quan s\u00E1t</h3>").concat(rs.length ? plot(rs, p.target) : 'Chưa có dữ liệu trong khoảng này.', "<p class=\"muted\">C\u00E1c \u0111i\u1EC3m l\u00E0 l\u1EA7n ghi nh\u1EADn, kho\u1EA3ng tr\u1ED1ng kh\u00F4ng ph\u1EA3i gi\u00E1 kh\u00F4ng \u0111\u1ED5i. Gi\u00E1 ch\u01B0a chu\u1EA9n h\u00F3a theo khu v\u1EF1c v\u00E0 ph\u00ED l\u1EAFp \u0111\u1EB7t.</p></div><div class=\"card\">").concat(table(['Thời điểm', 'Model', 'Nguồn', 'Giá/chiếc', 'Khu vực', ''], rs.slice().reverse().map(function (r) { return [datefmt(r.date), E(r.model || 'Chưa rõ'), E(r.platform) + ' / ' + E(r.shop), money(r.price), E(r.region || '—'), btn('Xem/sửa', "editPrice(".concat(arg(r.id), ")"))]; })), "</div>"); }
function editPrice(id) { var x = D.prices.find(function (x) { return x.id === id; }); dealForm(x.productId, __assign(__assign({}, x), { total: x.total || x.price * x.qty })); }
function plot(rs, target) { var ys = rs.map(function (x) { return x.price; }); if (target)
    ys.push(target); var lo = Math.min.apply(Math, __spreadArray([], __read(ys), false)) * .97, hi = Math.max.apply(Math, __spreadArray([], __read(ys), false)) * 1.03, t0 = new Date(rs[0].date).getTime(), t1 = new Date(rs.at(-1).date).getTime(), xx = function (x) { return 50 + (t1 === t0 ? 280 : (new Date(x.date).getTime() - t0) / (t1 - t0) * 560); }, yy = function (y) { return 210 - (y - lo) / (hi - lo || 1) * 185; }; return "<svg class=\"plot\" viewBox=\"0 0 650 250\" aria-label=\"Bi\u1EC3u \u0111\u1ED3 gi\u00E1\">".concat([0, .25, .5, .75, 1].map(function (f) { var v = lo + (hi - lo) * f, y = yy(v); return "<line x1=\"50\" y1=\"".concat(y, "\" x2=\"610\" y2=\"").concat(y, "\" stroke=\"#dce5ea\"/><text x=\"45\" y=\"").concat(y + 4, "\" text-anchor=\"end\" font-size=\"10\" fill=\"#657487\">").concat((v / 1e6).toFixed(2), "tr</text>"); }).join('')).concat(target ? "<line x1=\"50\" x2=\"610\" y1=\"".concat(yy(target), "\" y2=\"").concat(yy(target), "\" stroke=\"#af779c\" stroke-dasharray=\"5 4\"/>") : '').concat(rs.map(function (x) { return "<circle cx=\"".concat(xx(x), "\" cy=\"").concat(yy(x.price), "\" r=\"4\" fill=\"#d34c86\"><title>").concat(E(datefmt(x.date) + ' · ' + money(x.price)), "</title></circle>"); }).join(''), "<text x=\"50\" y=\"236\" font-size=\"11\">").concat(E(datefmt(rs[0].date).split(' ')[0]), "</text><text x=\"610\" y=\"236\" text-anchor=\"end\" font-size=\"11\">").concat(E(datefmt(rs.at(-1).date).split(' ')[0]), "</text></svg>"); }
function voucher() { var vv = D.vouchers; return head('Voucher & tối ưu', 'Tính thử lợi ích; bạn phải xác nhận điều kiện voucher trong app.', btn('+ Lưu voucher', 'voucherForm()', '')) + "<div class=\"card\"><h3>Th\u1EED ph\u00E2n b\u1ED5 m\u1ED9t voucher</h3><div class=\"formgrid\">".concat(field('vp', 'Giảm (%)', 20, 'number', 'id="vp" min="0" max="100"')).concat(field('vc', 'Trần giảm (đ)', 1000000, 'number', 'id="vc" min="0"')).concat(field('vm', 'Đơn tối thiểu (đ)', 0, 'number', 'id="vm" min="0"'), "</div><p class=\"muted\">Nh\u1EADp gi\u00E1 tr\u01B0\u1EDBc voucher s\u00E0n (\u0111\u00E3 tr\u1EEB voucher shop), ch\u1EC9 \u0111\u00E1nh d\u1EA5u s\u1EA3n ph\u1EA9m th\u1EF1c s\u1EF1 \u0111\u1EE7 \u0111i\u1EC1u ki\u1EC7n.</p>").concat(D.products.filter(function (p) { return remain(p) > 0 && p.active; }).map(function (p) { return "<div class=\"listrow row\"><label class=\"check\" style=\"flex:1\"><input class=\"eligible\" type=\"checkbox\" data-p=\"".concat(E(p.id), "\">").concat(pname(p), "</label><input class=\"vprice\" data-p=\"").concat(E(p.id), "\" type=\"number\" min=\"0\" placeholder=\"Gi\u00E1 tr\u01B0\u1EDBc voucher\" style=\"width:150px\"></div>"); }).join(''), "<div class=\"actions\">").concat(btn('Tính phương án', 'calcVoucher()', ''), "</div><div id=\"vresult\"></div></div><div class=\"card\"><h3>Kho voucher</h3>").concat(vv.map(function (v) { return "<div class=\"listrow row spread\"><div><b>".concat(E(v.name), "</b><br><small>").concat(E(v.platform), " \u00B7 H\u1EBFt h\u1EA1n ").concat(E(v.expiry || 'chưa rõ'), " \u00B7 ").concat(E(v.notes || ''), "</small></div>").concat(btn('Sửa', "voucherForm(".concat(arg(v.id), ")")), "</div>"); }).join('') || 'Chưa lưu voucher.', "</div>"); }
function calcVoucher() { var pct = Math.max(0, Math.min(100, N($('#vp').value))), cap = N($('#vc').value), min = N($('#vm').value), r = __spreadArray([], __read(document.querySelectorAll('.eligible:checked')), false).map(function (el) { var p = product(el.dataset.p), price = N(__spreadArray([], __read(document.querySelectorAll('.vprice')), false).find(function (x) { return x.dataset.p === p.id; }).value), disc = Math.min(price * pct / 100, cap); return { p: p, price: price, disc: disc, final: price - disc, benefit: p.target ? p.target - price + disc : null }; }).filter(function (r) { return r.price > 0 && r.price >= min; }).sort(function (a, b) { var _a, _b; return ((_a = b.benefit) !== null && _a !== void 0 ? _a : -Infinity) - ((_b = a.benefit) !== null && _b !== void 0 ? _b : -Infinity) || b.disc - a.disc; }); $('#vresult').innerHTML = r.length ? '<h3>So sánh (theo chênh lệch so với mục tiêu)</h3>' + table(['Sản phẩm', 'Giảm', 'Sau mã', 'So với mục tiêu'], r.map(function (x) { return [E(x.p.name), money(x.disc), money(x.final), x.benefit === null ? '—' : (x.benefit >= 0 ? 'Tiết kiệm ' : 'Cao hơn ') + money(Math.abs(x.benefit))]; })) : 'Chưa có sản phẩm đủ điều kiện.'; }
function voucherForm(id) { var v = D.vouchers.find(function (x) { return x.id === id; }) || {}; modal('Lưu voucher', "<div class=\"formgrid\">".concat(field('name', 'Mã / tên voucher', v.name, 'text', 'required')).concat(field('platform', 'Sàn', v.platform)).concat(field('percent', '% giảm', v.percent, 'number', 'min="0" max="100"')).concat(field('cap', 'Trần giảm', v.cap, 'number', 'min="0"')).concat(field('minimum', 'Đơn tối thiểu', v.minimum, 'number', 'min="0"')).concat(field('expiry', 'Ngày hết hạn', v.expiry, 'date')).concat(field('uses', 'Số lượt còn lại', v.uses, 'number', 'min="0"'), "</div>").concat(note('notes', 'Điều kiện', v.notes)), function (o) { return save('vouchers', __assign(__assign({}, v), o)); }, id ? delrec('vouchers', id) : null); }
function orders() { return head('Mua hàng & bảo hành', 'Theo dõi giá vốn, từng đơn hàng, serial và phòng lắp đặt.', btn('+ Ghi đơn hàng', 'orderForm()', '')) + "<div class=\"card\"><h3>Gi\u00E1 v\u1ED1n b\u00ECnh qu\u00E2n</h3>".concat(table(['Sản phẩm', 'Đã mua / cần', 'Giá vốn/chiếc (gồm phí đã nhập)'], D.products.map(function (p) { var os = D.orders.filter(function (o) { return o.productId === p.id && o.status !== 'cancelled'; }), q = bought(p.id); return [E(p.name), q + '/' + p.qty, q ? money(Math.round(os.reduce(function (s, o) { return s + total(o); }, 0) / q)) : '—']; })), "</div><div class=\"card\"><h3>\u0110\u01A1n h\u00E0ng</h3>").concat(D.orders.map(function (o) { return "<div class=\"listrow\"><div class=\"row spread\"><b>".concat(E(product(o.productId).name), " \u00D7 ").concat(o.qty, "</b><span class=\"tag\">").concat(E(o.status), "</span></div><p>").concat(money(total(o)), " \u00B7 ").concat(E(o.shop || '—'), " \u00B7 ").concat(E(o.date || '—'), "</p><small>Model: ").concat(E(o.model || '—'), " \u00B7 Ph\u00F2ng: ").concat(E(o.room || '—'), " \u00B7 Serial: ").concat(E(o.serial || '—'), " \u00B7 BH \u0111\u1EBFn: ").concat(E(o.warranty || '—'), "</small><div class=\"actions\">").concat(link(o.invoice, 'Hóa đơn')).concat(btn('Sửa', "orderForm(".concat(arg(o.id), ")")), "</div></div>"); }).join('') || 'Chưa ghi nhận đơn hàng.', "</div><div class=\"card\"><div class=\"row spread\"><h3>B\u00E1o gi\u00E1 mua s\u1ED1 l\u01B0\u1EE3ng l\u1EDBn</h3>").concat(btn('+ Báo giá', 'quoteForm()'), "</div>").concat(D.quotes.map(function (q) { return "<div class=\"listrow row spread\"><div><b>".concat(E(product(q.productId).name), " \u00B7 ").concat(E(q.shop), "</b><br><small>").concat(E(q.qty), " chi\u1EBFc \u00B7 ").concat(money(q.price), " / chi\u1EBFc \u00B7 T\u1ED5ng g\u1ED3m ph\u00ED: ").concat(money(N(q.qty) * N(q.price) + N(q.extra)), "</small><br><small>").concat(E(q.notes || ''), "</small></div>").concat(btn('Sửa', "quoteForm(".concat(arg(q.id), ")")), "</div>"); }).join('') || 'Chưa có báo giá.', "</div>"); }
function orderForm(id, pid) { var o = D.orders.find(function (x) { return x.id === id; }) || { productId: pid, qty: 1, status: 'ordered', date: new Date().toISOString().slice(0, 10) }; modal('Đơn hàng / bảo hành', "<label>S\u1EA3n ph\u1EA9m<select name=\"productId\">".concat(plist(o.productId), "</select></label><div class=\"formgrid\">").concat(field('model', 'Model', o.model)).concat(field('shop', 'Nơi mua', o.shop)).concat(field('qty', 'Số lượng', o.qty, 'number', 'min="1" required')).concat(field('price', 'Giá thực trả mỗi chiếc', o.price, 'number', 'min="1" required')).concat(field('extra', 'Phí ngoài giá (tổng)', o.extra || 0, 'number', 'min="0"')).concat(field('date', 'Ngày mua', o.date, 'date')).concat(sel('status', 'Trạng thái', [['ordered', 'Đã đặt'], ['received', 'Đã nhận'], ['installed', 'Đã lắp'], ['cancelled', 'Đã hủy']], o.status)).concat(field('room', 'Phòng / vị trí', o.room)).concat(field('serial', 'Serial (mỗi chiếc một dòng hoặc tách đơn)', o.serial)).concat(field('warranty', 'Hạn bảo hành', o.warranty, 'date')).concat(field('invoice', 'Link hóa đơn riêng', o.invoice, 'url'), "</div>").concat(note('notes', 'Ghi chú bảo hành / lắp đặt', o.notes)), function (x) { return save('orders', __assign(__assign(__assign({}, o), x), { qty: N(x.qty), price: N(x.price), extra: N(x.extra) })); }, id ? delrec('orders', id) : null); }
function quoteForm(id) { var q = D.quotes.find(function (x) { return x.id === id; }) || { qty: 15 }; modal('Báo giá tổng kho', "<label>S\u1EA3n ph\u1EA9m<select name=\"productId\">".concat(plist(q.productId), "</select></label><div class=\"formgrid\">").concat(field('shop', 'Nhà bán', q.shop, 'text', 'required')).concat(field('qty', 'Số chiếc', q.qty, 'number', 'min="1" required')).concat(field('price', 'Đơn giá', q.price, 'number', 'min="1" required')).concat(field('extra', 'Tổng phí ngoài đơn giá', q.extra || 0, 'number', 'min="0"')).concat(field('expiry', 'Hiệu lực đến', q.expiry, 'date'), "</div>").concat(note('notes', 'Model, lắp đặt, bảo hành, điều kiện', q.notes)), function (o) { return save('quotes', __assign(__assign({}, q), o)); }, id ? delrec('quotes', id) : null); }
function settings() { var c = D.settings; return head('Cài đặt', 'Lịch theo giờ Việt Nam, nguồn dữ liệu và kết nối riêng.') + "<div class=\"card\"><form id=\"config\" onsubmit=\"saveConfig(event)\"><h3>L\u1ECBch c\u1EADp nh\u1EADt</h3><div class=\"formgrid\">".concat(field('normal', 'Ngày thường', c.normal, 'time', 'required')).concat(field('s0', 'Ngày sale · sáng', c.sale[0], 'time', 'required')).concat(field('s1', 'Ngày sale · chiều', c.sale[1], 'time', 'required')).concat(field('s2', 'Ngày sale · tối', c.sale[2], 'time', 'required')).concat(field('region', 'Khu vực giá mặc định', c.region), "</div>").concat(check('double', 'Ngày đôi (1.1 đến 12.12)', c.double)).concat(check('mid', 'Ngày 15 hàng tháng', c.mid)).concat(check('end', 'Từ ngày 25 đến hết tháng', c.end)).concat(note('dates', 'Ngày sale bổ sung (YYYY-MM-DD, cách nhau bởi dấu phẩy)', c.dates), "<h3>Gemini t\u00F9y ch\u1ECDn</h3><small>").concat(D.hasGemini ? 'Đã lưu key phía máy chủ.' : 'Chưa có key. OCR vẫn miễn phí.', " Ch\u1EC9 s\u1EED d\u1EE5ng project mi\u1EC5n ph\u00ED kh\u00F4ng b\u1EADt billing. Kh\u00F4ng t\u1EF1 \u0111\u1ED9ng g\u1ECDi API.</small>").concat(field('geminiKey', 'Key mới (không hiện lại key cũ)', '', 'password', 'autocomplete="off"')).concat(field('model', 'Model Gemini', c.model), "<h3>Telegram t\u00F9y ch\u1ECDn</h3>").concat(check('telegram', 'Gửi cảnh báo giá website đạt mục tiêu khi xác nhận còn hàng', c.telegram)).concat(field('telegramToken', 'Bot token mới', '', 'password', 'autocomplete="off"')).concat(field('telegramChat', 'Chat ID mới', ''), "<div class=\"actions\"><button type=\"submit\">L\u01B0u c\u00E0i \u0111\u1EB7t</button></div></form><div class=\"actions\">").concat(btn('Bật lịch tự động', "callAction('installSchedule')")).concat(btn('Tắt lịch', "callAction('stopSchedule')")).concat(btn('Test Telegram', "callAction('testTelegram')"), "</div><small>L\u1ECBch ki\u1EC3m tra theo c\u1EEDa s\u1ED5 2 gi\u1EDD, m\u1ED7i 15 ph\u00FAt t\u1ED1i \u0111a 12 ngu\u1ED3n ch\u01B0a ch\u1EA1y. C\u00F3 th\u1EC3 l\u1EC7ch gi\u1EDD, kh\u00F4ng \u0111\u1EA3m b\u1EA3o \u0111\u1EE7 n\u1EBFu l\u1ED7i ho\u1EB7c v\u01B0\u1EE3t h\u1EA1n m\u1EE9c.</small></div><div class=\"card\"><h3>D\u1EEF li\u1EC7u</h3><p>").concat(D.dbUrl ? link(D.dbUrl, 'Mở Google Sheets riêng') : 'Đang lưu cục bộ', "</p><div class=\"actions\">").concat(btn('Tải lại dữ liệu', 'act(load)')).concat(btn('Xuất JSON', 'exportData()')).concat(btn('Áp dụng danh sách V2/V3', 'applyPlan()'), "</div><small>B\u1EA3n JSON kh\u00F4ng ch\u1EE9a key ho\u1EB7c token; \u1EA3nh l\u01B0u tr\u00EAn Drive kh\u00F4ng n\u1EB1m trong JSON.</small></div>"); }
function saveConfig(e) {
    var _this = this;
    e.preventDefault();
    act(function () { return __awaiter(_this, void 0, void 0, function () { var o; return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                o = Object.fromEntries(new FormData(e.target));
                e.target.querySelectorAll('input[type=checkbox]').forEach(function (x) { return o[x.name] = x.checked; });
                o.sale = [o.s0, o.s1, o.s2];
                delete o.s0;
                delete o.s1;
                delete o.s2;
                return [4, api('saveSettings', o)];
            case 1:
                _a.sent();
                return [4, load()];
            case 2:
                _a.sent();
                toast('Đã lưu cấu hình');
                return [2];
        }
    }); }); });
}
function callAction(n) {
    var _this = this;
    act(function () { return __awaiter(_this, void 0, void 0, function () { var _a; return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                _a = toast;
                return [4, api(n)];
            case 1: return [2, _a.apply(void 0, [_b.sent()])];
        }
    }); }); });
}
function exportData() { var x = JSON.stringify(D, null, 2), u = URL.createObjectURL(new Blob([x], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = 'sale-hunter-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(function () { return URL.revokeObjectURL(u); }, 1000); }
startApp();
