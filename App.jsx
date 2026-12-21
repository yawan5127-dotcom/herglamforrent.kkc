import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { Heart, Menu, X, Plus, LogIn, LogOut, Upload, Trash2, CalendarDays, Instagram } from 'lucide-react';

const money = n => `฿${Number(n || 0).toLocaleString('th-TH')}`;

export default function App() {
  const [products, setProducts] = useState([]);
  const [photos, setPhotos] = useState({});
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [booking, setBooking] = useState(null);
  const [customer, setCustomer] = useState({name:'', phone:'', start:'', end:'', notes:''});
  const [menuOpen, setMenuOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({name:'',description:'',price_per_day:'',deposit:'',size:'',color:''});
  const [files, setFiles] = useState([]);

  async function loadProducts() {
    if (!supabase) { setLoading(false); return; }
    const { data, error } = await supabase.from('products').select('*').eq('is_active', true).order('created_at', {ascending:false});
    if (error) setNotice(error.message);
    const rows = data || [];
    setProducts(rows);
    const ids = rows.map(p => p.id);
    if (ids.length) {
      const { data: pics } = await supabase.from('product_images').select('*').in('product_id', ids).order('sort_order');
      const map = {};
      (pics || []).forEach(p => (map[p.product_id] ||= []).push(p.image_url));
      setPhotos(map);
    }
    setLoading(false);
  }

  async function checkAdmin(user) {
    if (!user || !supabase) { setAdmin(false); return; }
    const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
    setAdmin(data?.role === 'admin');
  }

  useEffect(() => {
    loadProducts();
     if (!supabase) return;

    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      checkAdmin(s?.user);
      if (event === 'PASSWORD_RECOVERY') setResetMode(true);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function updatePassword(e) {
  e.preventDefault();
  setNotice('');

  if (newPassword.length < 8) {
    setNotice('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร');
    return;
  }

  if (newPassword !== confirmPassword) {
    setNotice('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    return;
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword
  });

  if (error) {
    setNotice(error.message);
    return;
  }

  setNotice('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
  setResetMode(false);
  setNewPassword('');
  setConfirmPassword('');
}
  async function sendResetEmail() {
  setNotice('');

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin
  });

  setNotice(error
    ? error.message
    : 'ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลแล้ว กรุณาตรวจสอบกล่องจดหมาย'
  );
}
    async function signIn(e) {
    e.preventDefault(); setNotice('');
    const { error } = await supabase.auth.signInWithPassword({email, password});
    setNotice(error ? error.message : 'เข้าสู่ระบบแล้ว');
    if (!error) setShowLogin(false);
  }
  async function signOut() { await supabase.auth.signOut(); setNotice('ออกจากระบบแล้ว'); }

  async function addProduct(e) {
    e.preventDefault();
    if (!supabase || !admin) return;
    if (!files.length) { setNotice('กรุณาเลือกรูปอย่างน้อย 1 รูป'); return; }
    const { data: product, error } = await supabase.from('products').insert({
      ...newProduct, price_per_day:Number(newProduct.price_per_day), deposit:Number(newProduct.deposit || 0), is_active:true
    }).select().single();
    if (error) { setNotice(error.message); return; }
    const uploaded = [];
    for (let i=0; i<files.length; i++) {
      const file = files[i];
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${product.id}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('product-images').upload(path, file, {upsert:false});
      if (upErr) { setNotice(`บันทึกชุดแล้ว แต่รูปที่ ${i+1} อัปโหลดไม่สำเร็จ: ${upErr.message}`); continue; }
      const { data: pub } = supabase.storage.from('product-images').getPublicUrl(path);
      const { error: rowErr } = await supabase.from('product_images').insert({product_id:product.id,image_url:pub.publicUrl,storage_path:path,sort_order:i});
      if (rowErr) setNotice(`อัปโหลดรูปแล้ว แต่บันทึกรายการรูปไม่สำเร็จ: ${rowErr.message}`);
      uploaded.push(pub.publicUrl);
    }
    setNewProduct({name:'',description:'',price_per_day:'',deposit:'',size:'',color:''});
    setFiles([]); setNotice('เพิ่มชุดเรียบร้อยแล้ว'); loadProducts();
  }

  async function submitBooking(e) {
    e.preventDefault();
    // Guest booking is intentionally not sent directly from the browser.
    // A secure server-side endpoint/Edge Function must validate and insert bookings.
    setNotice('ระบบจองกำลังเตรียมเชื่อมต่ออย่างปลอดภัย กรุณาติดต่อร้านเพื่อจองชั่วคราว');
  }

  if (!supabase) return <main className="setup"><div className="setup-card"><div className="brand-mark">♡</div><h1>Herglamforrent.kkc</h1><p>เว็บไซต์เช่าชุดโทนชมพูหวานละมุน</p><h2>ตั้งค่าการเชื่อมต่อก่อนใช้งาน</h2><p>เพิ่มค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY ใน Environment Variables ของ Vercel ตามคู่มือ SETUP.md</p></div></main>;
  if (resetMode) return (
    <main className="setup">
      <form className="setup-card" onSubmit={updatePassword}>
        <div className="brand-mark">♡</div>
        <h1>ตั้งรหัสผ่านใหม่</h1>
        <label>
          รหัสผ่านใหม่
          <input
            type="password"
            minLength={8}
            required
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
          />
        </label>
        <label>
          ยืนยันรหัสผ่านใหม่
          <input
            type="password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
          />
        </label>
        <button className="primary" type="submit">
          บันทึกรหัสผ่านใหม่
        </button>
        {notice && <p>{notice}</p>}
      </form>
    </main>
  );
  return <div>
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark">♡</span><span>Herglamforrent<span className="brand-small">.kkc</span></span></a>
      <nav><a href="#collection">ชุดเช่าทั้งหมด</a><a href="#how">วิธีเช่า</a><a href="#contact">ติดต่อร้าน</a></nav>
      <div className="head-actions">{session && admin ? <button className="outline small" onClick={()=>document.getElementById('admin').scrollIntoView({behavior:'smooth'})}>จัดการร้าน</button> : null}<button className="icon-btn" onClick={()=>setMenuOpen(!menuOpen)} aria-label="เมนู">{menuOpen?<X/>:<Menu/>}</button></div>
    </header>
    {menuOpen && <div className="mobile-menu"><a href="#collection" onClick={()=>setMenuOpen(false)}>ชุดเช่าทั้งหมด</a><a href="#how" onClick={()=>setMenuOpen(false)}>วิธีเช่า</a><a href="#contact" onClick={()=>setMenuOpen(false)}>ติดต่อร้าน</a><button className="outline" onClick={()=>{setShowLogin(true);setMenuOpen(false)}}><LogIn size={16}/> เข้าสู่ระบบเจ้าของร้าน</button></div>}
    <section className="hero"><div className="hero-copy"><span className="eyebrow">DRESS RENTAL • THAILAND</span><h1>สวยในวันพิเศษ<br/><em>ในแบบที่เป็นคุณ</em></h1><p>เลือกชุดที่ใช่ เติมความมั่นใจให้ทุกโมเมนต์พิเศษของคุณ</p><a className="primary" href="#collection">เลือกชมชุดเลย <Heart size={16}/></a><div className="hero-note">♡ คัดสรรชุดสวยสำหรับวันสำคัญของคุณ</div></div><div className="hero-art"><div className="hero-circle"></div><div className="hero-card"><div className="hanger">♡</div><span>YOUR SPECIAL DAY</span></div><div className="sparkle s1">✦</div><div className="sparkle s2">✧</div></div></section>
    <section className="intro" id="how"><span className="eyebrow">A LITTLE LOVE FOR YOU</span><h2>เช่าชุดง่าย ๆ ใน 3 ขั้นตอน</h2><div className="steps"><div><b>01</b><h3>เลือกชุดที่ชอบ</h3><p>เลือกดูแบบและรายละเอียดชุดที่ถูกใจ</p></div><div><b>02</b><h3>แจ้งวันใช้งาน</h3><p>กรอกข้อมูลติดต่อและวันที่ต้องการเช่า</p></div><div><b>03</b><h3>รอยืนยันจากร้าน</h3><p>ร้านติดต่อกลับเพื่อยืนยันการจอง</p></div></div></section>
    <section className="collection" id="collection"><div className="section-heading"><div><span className="eyebrow">THE COLLECTION</span><h2>ชุดสวยรอให้คุณเลือก</h2><p>ค้นพบลุคที่ใช่สำหรับวันพิเศษ</p></div><span className="count">{products.length} STYLES</span></div>
      {loading ? <p className="empty">กำลังโหลดชุดสวย ๆ ...</p> : products.length ? <div className="product-grid">{products.map(p=><article className="product-card" key={p.id}><div className="product-photo">{(photos[p.id]?.length || p.image_url) ? <img src={photos[p.id]?.[0] || p.image_url} alt={p.name}/> : <div className="photo-placeholder">♡<small>รูปชุดของคุณ</small></div>}<span className="photo-count">{photos[p.id]?.length || (p.image_url?1:0)} รูป</span></div><div className="product-info"><h3>{p.name}</h3><p>{p.description}</p><div className="product-meta">{p.size&&<span>ไซซ์ {p.size}</span>}{p.color&&<span>{p.color}</span>}</div><div className="price-row"><strong>{money(p.price_per_day)}<small> / วัน</small></strong><button className="primary mini" onClick={()=>{setBooking(p);setCustomer({name:'',phone:'',start:'',end:'',notes:''})}}>จองชุดนี้</button></div>{(photos[p.id]||[]).length>1&&<div className="thumbs">{photos[p.id].slice(1).map((u,i)=><img src={u} key={i} alt={`${p.name} รูปที่ ${i+2}`}/>)}</div>}</div></article>)}</div> : <div className="empty"><span>♡</span><h3>กำลังเตรียมคอลเลกชันชุดสวย</h3><p>เจ้าของร้านจะเพิ่มรูปและรายละเอียดชุดเร็ว ๆ นี้</p></div>}
    </section>
    <section className="contact" id="contact"><span className="eyebrow">LET'S TALK</span><h2>มีชุดในฝันอยู่ไหม?</h2><p>ติดต่อร้านเพื่อสอบถามรายละเอียดและวันว่างของชุดได้เลย</p></section>
    {session && admin && <section className="admin" id="admin"><div className="section-heading"><div><span className="eyebrow">STORE MANAGEMENT</span><h2>จัดการชุดของร้าน</h2><p>เพิ่มชุดพร้อมอัปโหลดรูปได้หลายรูปต่อชุด</p></div><button className="outline small" onClick={signOut}><LogOut size={15}/> ออกจากระบบ</button></div><form className="admin-form" onSubmit={addProduct}><div className="form-grid"><label>ชื่อชุด<input required value={newProduct.name} onChange={e=>setNewProduct({...newProduct,name:e.target.value})}/></label><label>ราคาเช่าต่อวัน (บาท)<input required type="number" min="0" value={newProduct.price_per_day} onChange={e=>setNewProduct({...newProduct,price_per_day:e.target.value})}/></label><label>เงินมัดจำ (บาท)<input type="number" min="0" value={newProduct.deposit} onChange={e=>setNewProduct({...newProduct,deposit:e.target.value})}/></label><label>ไซซ์<input value={newProduct.size} onChange={e=>setNewProduct({...newProduct,size:e.target.value})}/></label><label>สี<input value={newProduct.color} onChange={e=>setNewProduct({...newProduct,color:e.target.value})}/></label><label className="wide">รายละเอียด<textarea value={newProduct.description} onChange={e=>setNewProduct({...newProduct,description:e.target.value})}/></label><label className="wide upload-label"><Upload size={18}/> เลือกรูปชุดหลายรูป<input type="file" accept="image/*" multiple onChange={e=>setFiles(Array.from(e.target.files||[]))}/><small>{files.length ? `เลือกแล้ว ${files.length} รูป` : 'กดเพื่อเลือกรูปจากมือถือ'}</small></label></div><button className="primary" type="submit"><Plus size={16}/> เพิ่มชุด</button></form></section>}
    <footer><a className="brand" href="#"><span className="brand-mark">♡</span>Herglamforrent.kkc</a><p>Made with love ♡</p><button className="text-btn" onClick={()=>setShowLogin(true)}>เข้าสู่ระบบเจ้าของร้าน</button></footer>
    {showLogin && <div className="modal-backdrop" onClick={()=>setShowLogin(false)}><form className="modal" onSubmit={signIn} onClick={e=>e.stopPropagation()}><button type="button" className="modal-close" onClick={()=>setShowLogin(false)}><X/></button><span className="eyebrow">OWNER LOGIN</span><h2>เข้าสู่ระบบเจ้าของร้าน</h2><label>อีเมล<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>รหัสผ่าน<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button type="button" className="text-btn" onClick={sendResetEmail}>ลืมรหัสผ่าน? ส่งลิงก์ตั้งรหัสผ่านใหม่</button><button className="primary" type="submit">เข้าสู่ระบบ</button></form></div>}
    {booking && <div className="modal-backdrop" onClick={()=>setBooking(null)}><form className="modal" onSubmit={submitBooking} onClick={e=>e.stopPropagation()}><button type="button" className="modal-close" onClick={()=>setBooking(null)}><X/></button><span className="eyebrow">BOOK YOUR DRESS</span><h2>จอง {booking.name}</h2><p className="modal-price">{money(booking.price_per_day)} / วัน · มัดจำ {money(booking.deposit)}</p><label>ชื่อผู้จอง<input required value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})}/></label><label>เบอร์โทร<input required type="tel" value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})}/></label><div className="form-grid"><label>วันเริ่มเช่า<input required type="date" value={customer.start} onChange={e=>setCustomer({...customer,start:e.target.value})}/></label><label>วันคืนชุด<input required type="date" value={customer.end} onChange={e=>setCustomer({...customer,end:e.target.value})}/></label></div><label>หมายเหตุ<textarea value={customer.notes} onChange={e=>setCustomer({...customer,notes:e.target.value})}/></label><button className="primary" type="submit"><CalendarDays size={16}/> ส่งคำขอจอง</button><small>ระบบจะเปิดรับคำขอจองเมื่อเชื่อมต่อส่วนประมวลผลอย่างปลอดภัยเรียบร้อย</small></form></div>}
    {notice && <div className="toast" onClick={()=>setNotice('')}>{notice} <X size={15}/></div>}
  </div>;
}

/* WINE RED - FULL WEBSITE THEME */
:root {
  --wine: #641D32;
  --wine-dark: #481323;
  --wine-light: #852B45;
  --rose: #B66A7D;
  --cream: #F8F1EF;
}

body {
  background: var(--cream) !important;
  color: var(--wine-dark) !important;
}

.topbar, footer {
  background: #FFF9F7 !important;
}

.brand, .topbar nav, .topbar nav a,
footer, .icon-btn {
  color: var(--wine) !important;
}

.hero {
  background: linear-gradient(120deg, #F3E1DF, #FFF9F7 60%, #E8CDD0) !important;
}

.hero h1, .intro h2, .section-heading h2,
.contact h2, .modal h2 {
  color: var(--wine) !important;
}

.hero h1 em, .eyebrow, .hero-note,
.steps b, .price-row strong {
  color: var(--wine-light) !important;
}

.hero-circle {
  background: #E8CDD0 !important;
}

.hero-card {
  background: linear-gradient(150deg, #FFF9F7, #E8CDD0) !important;
  color: var(--wine) !important;
}

.hanger, .sparkle {
  color: var(--rose) !important;
}

.primary {
  background: var(--wine) !important;
  color: white !important;
  border-color: var(--wine) !important;
}

.primary:hover {
  background: var(--wine-dark) !important;
}

.outline {
  color: var(--wine) !important;
  border-color: var(--wine) !important;
}

.collection, .contact {
  background: #F1E3E1 !important;
}

.product-card, .modal, .admin-form {
  background: #FFF9F7 !important;
}

.product-photo, .photo-placeholder {
  background: #EAD7D5 !important;
}

.product-info h3, .empty h3 {
  color: var(--wine) !important;
}

.product-meta span {
  background: #F0DFE0 !important;
  color: var(--wine) !important;
}

.admin {
  background: #F8F1EF !important;
}

.admin-form input, .admin-form textarea,
.modal input, .modal textarea {
  border-color: #D9B9BD !important;
}

.upload-label {
  border-color: var(--wine-light) !important;
}

.text-btn, .modal-close {
  color: var(--wine) !important;
}

.toast {
  background: var(--wine-dark) !important;
  color: white !important;
}

.setup {
  background: #F1E3E1 !important;
}


