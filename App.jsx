
import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';
import {
  Heart, Menu, X, Plus, LogIn, LogOut, Upload,
  Trash2, CalendarDays, Pencil, ImagePlus
} from 'lucide-react';

const money = n => `฿${Number(n || 0).toLocaleString('th-TH')}`;

const emptyProduct = {
  name: '',
  description: '',
  price_per_day: '',
  deposit: '',
  size: '',
  color: ''
};

export default function App() {
  const [products, setProducts] = useState([]);
  const [photos, setPhotos] = useState({});
  const [selectedImage, setSelectedImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [admin, setAdmin] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  // ข้อมูลโปรไฟล์สมาชิก
const [customerProfile, setCustomerProfile] = useState(null);
const [customerRewards, setCustomerRewards] = useState(null);
const [loadingCustomerProfile, setLoadingCustomerProfile] = useState(false);
  const [notice, setNotice] = useState('');
  const [booking, setBooking] = useState(null);
  const [customer, setCustomer] = useState({
    name: '', phone: '', start: '', end: '', notes: ''
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [newProduct, setNewProduct] = useState(emptyProduct);
  const [files, setFiles] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [rentalBookings, setRentalBookings] = useState([]);
const [loadingBookings, setLoadingBookings] = useState(false);

  // ระบบสมาชิกของลูกค้า
  const [showCustomerLogin, setShowCustomerLogin] = useState(false);
  const [customerMode, setCustomerMode] = useState('login');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPassword, setCustomerPassword] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerBirthDate, setCustomerBirthDate] = useState('');

  async function loadProducts() {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) {
      setNotice(error.message);
      setLoading(false);
      return;
    }

    const rows = data || [];
    setProducts(rows);

    if (rows.length) {
      const { data: pics, error: picError } = await supabase
        .from('product_images')
        .select('*')
        .in('product_id', rows.map(p => p.id))
        .order('sort_order');

      if (picError) setNotice(picError.message);

      const map = {};
      (pics || []).forEach(p => {
        (map[p.product_id] ||= []).push(p.image_url);
      });

      setPhotos(map);
    } else {
      setPhotos({});
    }

    setLoading(false);
  }

  async function checkAdmin(user) {
    if (!user || !supabase) {
      setAdmin(false);
      return;
    }

    const { data } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    setAdmin(data?.role === 'admin');
  }

  useEffect(() => {
    if (!supabase) return;

    loadProducts();

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      checkAdmin(data.session?.user);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
    (event, s) => {
  setSession(s);
  checkAdmin(s?.user);

  if (s?.user) {
    loadCustomerData(s.user.id);
  } else {
    setCustomerProfile(null);
    setCustomerRewards(null);
  }

  if (event === 'PASSWORD_RECOVERY') setResetMode(true);
}
    );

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
      : 'ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลแล้ว'
    );
  }

  async function signIn(e) {
    e.preventDefault();
    setNotice('');

    const { error } = await supabase.auth.signInWithPassword({
      email, password
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice('เข้าสู่ระบบแล้ว');
      setShowLogin(false);
    }
  }
  async function loadCustomerData(userId) {
  if (!supabase || !userId) return;

  setLoadingCustomerProfile(true);

  try {
    const { data: profile, error: profileError } = await supabase
      .from('customer_profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    const { data: rewards, error: rewardsError } = await supabase
      .from('customer_rewards')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (profileError) throw profileError;
    if (rewardsError) throw rewardsError;

    setCustomerProfile(profile);
    setCustomerRewards(rewards);
  } catch (error) {
    setNotice('โหลดข้อมูลสมาชิกไม่สำเร็จ: ' + error.message);
  } finally {
    setLoadingCustomerProfile(false);
  }
}
async function signOut() {
  if (!supabase) return;

  const { error } = await supabase.auth.signOut();

  if (error) {
    setNotice(error.message);
    return;
  }

  setNotice('ออกจากระบบแล้ว');
}

async function customerSignUp(e) {
  e.preventDefault();

  if (!supabase) return;

  const { data, error } = await supabase.auth.signUp({
    email: customerEmail,
    password: customerPassword,
    options: {
      data: {
        full_name: customerName,
        birth_date: customerBirthDate
      }
    }
  });

  if (error) {
    setNotice(error.message);
    return;
  }

  setNotice(
    data.session
      ? 'สมัครสมาชิกสำเร็จแล้ว'
      : 'สมัครสำเร็จ กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ'
  );

  setShowCustomerLogin(false);
}

async function customerSignIn(e) {
  e.preventDefault();

  if (!supabase) return;

  const { error } = await supabase.auth.signInWithPassword({
    email: customerEmail,
    password: customerPassword
  });

  if (error) {
    setNotice(error.message);
    return;
  }

  setNotice('เข้าสู่ระบบสมาชิกสำเร็จ');
  setShowCustomerLogin(false);
}
  function resetForm() {
    setNewProduct(emptyProduct);
    setFiles([]);
    setEditingId(null);
  }

  function startEdit(p) {
    setEditingId(p.id);
    setNewProduct({
      name: p.name || '',
      description: p.description || '',
      price_per_day: p.price_per_day ?? '',
      deposit: p.deposit ?? '',
      size: p.size || '',
      color: p.color || ''
    });
    setFiles([]);
    document.getElementById('admin')?.scrollIntoView({
      behavior: 'smooth'
    });
  }

  async function uploadPhotos(productId, selectedFiles) {
    const uploaded = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${productId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(path, file, { upsert: false });

      if (uploadError) {
        throw new Error(`รูปที่ ${i + 1}: ${uploadError.message}`);
      }

      const { data: pub } = supabase.storage
        .from('product-images')
        .getPublicUrl(path);

            const { error: rowError } = await supabase
        .from('product_images')
        .insert({
          product_id: productId,
          image_url: pub.publicUrl,
          storage_path: path,
          sort_order: i
        });

      if (rowError) {
        await supabase.storage.from('product-images').remove([path]);
        throw new Error(rowError.message);
      }

      uploaded.push(pub.publicUrl);
    }

    return uploaded;
  }

  async function saveProduct(e) {
    e.preventDefault();

    if (!supabase || !admin || saving) return;

    setSaving(true);
    setNotice('');

    try {
      let productId = editingId;

      if (editingId) {
        const { error } = await supabase
          .from('products')
          .update({
            ...newProduct,
            price_per_day: Number(newProduct.price_per_day),
            deposit: Number(newProduct.deposit || 0)
          })
          .eq('id', editingId);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('products')
          .insert({
            ...newProduct,
            price_per_day: Number(newProduct.price_per_day),
            deposit: Number(newProduct.deposit || 0),
            is_active: true
          })
          .select()
          .single();

        if (error) throw error;
        productId = data.id;
      }

      if (files.length) {
        await uploadPhotos(productId, files);
      }

      resetForm();
      await loadProducts();
      setNotice(editingId
        ? 'แก้ไขสินค้าเรียบร้อยแล้ว'
        : 'เพิ่มชุดเรียบร้อยแล้ว'
      );
    } catch (error) {
      setNotice(`ไม่สำเร็จ: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(p) {
    if (!admin) return;

    if (!window.confirm(`ต้องการลบชุด "${p.name}" ใช่ไหม?`)) {
      return;
    }

    setNotice('กำลังลบสินค้า...');

    try {
      const { data: pics, error: readError } = await supabase
        .from('product_images')
        .select('storage_path')
        .eq('product_id', p.id);

      if (readError) throw readError;

      const paths = (pics || [])
        .map(pic => pic.storage_path)
        .filter(Boolean);

      if (paths.length) {
        const { error: storageError } = await supabase.storage
          .from('product-images')
          .remove(paths);

        if (storageError) throw storageError;
      }

      const { error: deleteError } = await supabase
        .from('products')
        .delete()
        .eq('id', p.id);

      if (deleteError) throw deleteError;

      if (editingId === p.id) resetForm();

      await loadProducts();
      setNotice('ลบสินค้าเรียบร้อยแล้ว');
    } catch (error) {
      setNotice(`ลบไม่สำเร็จ: ${error.message}`);
    }
  }
async function submitBooking(e) {
  e.preventDefault();

  if (!supabase || !booking) return;

  if (customer.end < customer.start) {
    setNotice('วันคืนชุดต้องไม่ก่อนวันเริ่มเช่า');
    return;
  }
  async function submitBooking(e) {
  // โค้ดเดิมทั้งหมดของคุณ
}

// วางฟังก์ชัน loadRentalBookings() ตรงนี้
async function loadRentalBookings() {
  if (!supabase) return;

  setLoadingBookings(true);

  const { data, error } = await supabase
    .from('rental_bookings')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    setNotice('โหลดรายการจองไม่สำเร็จ: ' + error.message);
  } else {
    setRentalBookings(data || []);
  }

  setLoadingBookings(false);
}

  setSaving(true);

  try {
    const { error } = await supabase
      .from('rental_bookings')
      .insert({
        product_id: String(booking.id),
        product_name: booking.name,
        customer_name: customer.name,
        phone: customer.phone,
        start_date: customer.start,
        end_date: customer.end,
        notes: customer.notes,
        price_per_day: booking.price_per_day,
        deposit: booking.deposit
      });

    if (error) throw error;

    setNotice('ส่งคำขอจองสำเร็จแล้ว ร้านจะติดต่อกลับเพื่อยืนยัน');
    setBooking(null);
    setCustomer({
      name: '',
      phone: '',
      start: '',
      end: '',
      notes: ''
    });

  } catch (error) {
    setNotice('ส่งคำขอจองไม่สำเร็จ: ' + error.message);
  } finally {
    setSaving(false);
  }
}

  if (!supabase) {
    return (
      <main className="setup">
        <div className="setup-card">
          <div className="brand-mark">♡</div>
          <h1>Herglamforrent.kkc</h1>
          <p>เว็บไซต์เช่าชุดโทนชมพูหวานละมุน</p>
          <h2>ตั้งค่าการเชื่อมต่อก่อนใช้งาน</h2>
          <p>กรุณาตรวจสอบ Environment Variables ของ Vercel</p>
        </div>
      </main>
    );
  }

  if (resetMode) {
    return (
      <main className="setup">
        <form className="setup-card" onSubmit={updatePassword}>
          <div className="brand-mark">♡</div>
          <h1>ตั้งรหัสผ่านใหม่</h1>
          <label>
            รหัสผ่านใหม่
            <input type="password" minLength={8} required
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)} />
          </label>
          <label>
            ยืนยันรหัสผ่านใหม่
            <input type="password" minLength={8} required
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)} />
          </label>
          <button className="primary" type="submit">
            บันทึกรหัสผ่านใหม่
          </button>
          {notice && <p>{notice}</p>}
        </form>
      </main>
    );
  }

  return (
    <div>
      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-mark">♡</span>
          <span>Herglamforrent<span className="brand-small">.kkc</span></span>
        </a>
        <nav>
          <a href="#collection">ชุดเช่าทั้งหมด</a>
          <a href="#how">วิธีเช่า</a>
          <a href="#contact">ติดต่อร้าน</a>
        </nav>
        <div className="head-actions">
          {session && admin && (
            <button className="outline small"
              onClick={() => document.getElementById('admin')?.scrollIntoView({ behavior: 'smooth' })}>
              จัดการร้าน
            </button>
          )}
          <button className="icon-btn"
            onClick={() => setMenuOpen(!menuOpen)} aria-label="เมนู">
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-menu">
          <a href="#collection" onClick={() => setMenuOpen(false)}>ชุดเช่าทั้งหมด</a>
          <a href="#how" onClick={() => setMenuOpen(false)}>วิธีเช่า</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>ติดต่อร้าน</a>
          <button className="outline" onClick={() => {
            setShowLogin(true);
            setMenuOpen(false);
          }}>
            <LogIn size={16} /> เข้าสู่ระบบเจ้าของร้าน
          </button>
          <button
  className="outline"
  onClick={() => {
    setShowCustomerLogin(true);
    setCustomerMode('login');
    setMenuOpen(false);
  }}
>
  <LogIn size={16} /> เข้าสู่ระบบลูกค้า / สมัครสมาชิก
</button>
        </div>
      )}

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">DRESS RENTAL • THAILAND</span>
          <h1>สวยในวันพิเศษ<br /><em>ในแบบที่เป็นคุณ</em></h1>
          <p>เลือกชุดที่ใช่ เติมความมั่นใจให้ทุกโมเมนต์พิเศษของคุณ</p>
          <a className="primary" href="#collection">เลือกชมชุดเลย <Heart size={16} /></a>
          <div className="hero-note">♡ คัดสรรชุดสวยสำหรับวันสำคัญของคุณ</div>
        </div>
        <div className="hero-art">
          <div className="hero-circle"></div>
          <div className="hero-card">
            <div className="hanger">♡</div>
            <span>YOUR SPECIAL DAY</span>
          </div>
          <div className="sparkle s1">✦</div>
          <div className="sparkle s2">✧</div>
        </div>
      </section>

      <section className="intro" id="how">
        <span className="eyebrow">A LITTLE LOVE FOR YOU</span>
        <h2>เช่าชุดง่าย ๆ ใน 3 ขั้นตอน</h2>
        <div className="steps">
          <div><b>01</b><h3>เลือกชุดที่ชอบ</h3><p>เลือกดูแบบและรายละเอียดชุดที่ถูกใจ</p></div>
          <div><b>02</b><h3>แจ้งวันใช้งาน</h3><p>กรอกข้อมูลติดต่อและวันที่ต้องการเช่า</p></div>
          <div><b>03</b><h3>รอยืนยันจากร้าน</h3><p>ร้านติดต่อกลับเพื่อยืนยันการจอง</p></div>
        </div>
      </section>

      <section className="collection" id="collection">
        <div className="section-heading">
          <div>
            <span className="eyebrow">THE COLLECTION</span>
            <h2>ชุดสวยรอให้คุณเลือก</h2>
            <p>ค้นพบลุคที่ใช่สำหรับวันพิเศษ</p>
          </div>
          <span className="count">{products.length} STYLES</span>
        </div>

        {loading ? <p className="empty">กำลังโหลดชุดสวย ๆ ...</p> :
          products.length ? (
            <div className="product-grid">
              {products.map(p => {
                const images = [
  ...(photos[p.id] || []),
  ...(p.image_url ? [p.image_url] : [])
].filter(Boolean);

                return (
                  <article className="product-card" key={p.id}>
                    <div className="product-photo">
                   {images.length ? (
  <img
    key={`${p.id}-${images[0]}`}
    src={images[0]}
    alt={p.name}
    loading="lazy"
    onClick={() => setSelectedImage(images[0])}
style={{ cursor: 'zoom-in' }}
    onError={() => {
  setNotice(`URL รูปที่โหลดไม่ได้: ${images[0]}`);
}}
  />
) : (
  <div className="photo-placeholder">
    ♡<small>รูปชุดของคุณ</small>
  </div>
)}
                      <span className="photo-count">{images.length} รูป</span>
                    </div>
                    <div className="product-info">
                      <h3>{p.name}</h3>
                      <p>{p.description}</p>
                      <div className="product-meta">
                        {p.size && <span>ไซซ์ {p.size}</span>}
                        {p.color && <span>{p.color}</span>}
                      </div>
                      <div className="price-row">
                        <strong>{money(p.price_per_day)}<small> / วัน</small></strong>
                        <button className="primary mini" onClick={() => {
                          setBooking(p);
                          setCustomer({ name: '', phone: '', start: '', end: '', notes: '' });
                        }}>
                          จองชุดนี้
                        </button>
                      </div>
                      {images.length > 1 && (
                        <div className="thumbs">
                       {images.slice(1).map((u, i) => (
  <img
    src={u}
    key={i}
    alt={`${p.name} รูปที่ ${i + 2}`}
    onClick={() => setSelectedImage(u)}
    style={{ cursor: 'zoom-in' }}
  />
))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty">
              <span>♡</span>
              <h3>กำลังเตรียมคอลเลกชันชุดสวย</h3>
              <p>เจ้าของร้านจะเพิ่มรูปและรายละเอียดชุดเร็ว ๆ นี้</p>
            </div>
          )}
      </section>

      <section className="contact" id="contact">
        <span className="eyebrow">LET'S TALK</span>
        <h2>มีชุดในฝันอยู่ไหม?</h2>
        <p>ติดต่อร้านเพื่อสอบถามรายละเอียดและวันว่างของชุดได้เลย</p>
      </section>

      {session && admin && (
        <section className="admin" id="admin">
          <div className="section-heading">
            <div>
              <span className="eyebrow">STORE MANAGEMENT</span>
              <h2>จัดการชุดของร้าน</h2>
              <p>เพิ่ม แก้ไข ลบสินค้า และอัปโหลดรูปหลายรูป</p>
            </div>
            <button className="outline small" onClick={signOut}>
              <LogOut size={15} /> ออกจากระบบ
            </button>
          </div>

          <form className="admin-form" onSubmit={saveProduct}>
            <h3>{editingId ? 'แก้ไขสินค้า' : 'เพิ่มสินค้าใหม่'}</h3>
            <div className="form-grid">
              <label>ชื่อชุด
                <input required value={newProduct.name}
                  onChange={e => setNewProduct({ ...newProduct, name: e.target.value })} />
              </label>
              <label>ราคาเช่าต่อวัน (บาท)
                <input required type="number" min="0" value={newProduct.price_per_day}
                  onChange={e => setNewProduct({ ...newProduct, price_per_day: e.target.value })} />
              </label>
              <label>เงินมัดจำ (บาท)
                <input type="number" min="0" value={newProduct.deposit}
                  onChange={e => setNewProduct({ ...newProduct, deposit: e.target.value })} />
              </label>
              <label>ไซซ์
                <input value={newProduct.size}
                  onChange={e => setNewProduct({ ...newProduct, size: e.target.value })} />
              </label>
              <label>สี
                <input value={newProduct.color}
                  onChange={e => setNewProduct({ ...newProduct, color: e.target.value })} />
              </label>
              <label className="wide">รายละเอียด
                <textarea value={newProduct.description}
                  onChange={e => setNewProduct({ ...newProduct, description: e.target.value })} />
              </label>
              <label className="wide upload-label">
                <Upload size={18} /> เลือกรูปชุดหลายรูป
                <input type="file" accept="image/*" multiple
                  onChange={e => setFiles(Array.from(e.target.files || []))} />
                <small>{files.length ? `เลือกรูปใหม่ ${files.length} รูป` : 'กดเพื่อเลือกรูปจากมือถือ'}</small>
              </label>
            </div>
            <button className="primary" type="submit" disabled={saving}>
              {saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : <><Plus size={16} /> เพิ่มชุด</>}
            </button>
            {editingId && (
              <button type="button" className="outline" onClick={resetForm}>
                ยกเลิกการแก้ไข
              </button>
            )}
          </form>
          <div className="admin-products">
  <h3>รายการจองของลูกค้า ({rentalBookings.length})</h3>

  <button
    className="outline"
    type="button"
    onClick={loadRentalBookings}
    disabled={loadingBookings}
  >
    {loadingBookings ? 'กำลังโหลด...' : 'โหลดรายการจอง'}
  </button>

  {rentalBookings.length === 0 ? (
    <p>ยังไม่มีรายการจอง หรือกดโหลดรายการจองเพื่อตรวจสอบ</p>
  ) : (
    rentalBookings.map(item => (
      <div className="admin-product-row" key={item.id}>
        <strong>{item.product_name}</strong>
        <span>ลูกค้า: {item.customer_name}</span>
        <span>โทร: {item.phone}</span>
        <span>วันเช่า: {item.start_date}</span>
        <span>วันคืน: {item.end_date}</span>
        <span>สถานะ: {item.status}</span>
        <span>หมายเหตุ: {item.notes || '-'}</span>
      </div>
    ))
  )}
</div>

          <div className="admin-products">
            <h3>รายการสินค้า ({products.length})</h3>
            {products.map(p => (
              <div className="admin-product-row" key={p.id}>
                <strong>{p.name}</strong>
                <span>{money(p.price_per_day)} / วัน</span>
                <button className="outline small" type="button" onClick={() => startEdit(p)}>
                  <Pencil size={15} /> แก้ไข
                </button>
                <button className="outline small" type="button" onClick={() => deleteProduct(p)}>
                  <Trash2 size={15} /> ลบ
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
{session && !admin && (
  <section className="admin" id="customer-profile">
    <div className="section-heading">
      <div>
        <span className="eyebrow">MEMBER ACCOUNT</span>
        <h2>โปรไฟล์สมาชิก</h2>
        <p>ข้อมูลส่วนตัวและสิทธิประโยชน์ของคุณ</p>
      </div>
      <button className="outline small" onClick={signOut}>
        <LogOut size={15} /> ออกจากระบบ
      </button>
    </div>

    {loadingCustomerProfile ? (
      <p>กำลังโหลดข้อมูลสมาชิก...</p>
    ) : (
      <div className="admin-products">
        <h3>ข้อมูลส่วนตัว</h3>
        <p>ชื่อ: {customerProfile?.full_name || 'ยังไม่มีข้อมูล'}</p>
        <p>วันเกิด: {customerProfile?.birth_date || 'ยังไม่มีข้อมูล'}</p>

        <h3>คะแนนสะสม</h3>
        <p>แต้มปัจจุบัน: {customerRewards?.points ?? 0} แต้ม</p>
        <p>จำนวนครั้งที่เช่าสำเร็จ: {customerRewards?.completed_rentals ?? 0} ครั้ง</p>
      </div>
    )}
  </section>
)}
      <footer>
        <a className="brand" href="#"><span className="brand-mark">♡</span>Herglamforrent.kkc</a>
        <p>Made with love ♡</p>
        <button className="text-btn" onClick={() => setShowLogin(true)}>เข้าสู่ระบบเจ้าของร้าน</button>
      </footer>

      {showLogin && (
        <div className="modal-backdrop" onClick={() => setShowLogin(false)}>
          <form className="modal" onSubmit={signIn} onClick={e => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setShowLogin(false)}><X /></button>
            <span className="eyebrow">OWNER LOGIN</span>
            <h2>เข้าสู่ระบบเจ้าของร้าน</h2>
            <label>อีเมล
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} />
            </label>
            <label>รหัสผ่าน
              <input type="password" required value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            <button type="button" className="text-btn" onClick={sendResetEmail}>
              ลืมรหัสผ่าน? ส่งลิงก์ตั้งรหัสผ่านใหม่
            </button>
            <button className="primary" type="submit">เข้าสู่ระบบ</button>
          </form>
        </div>
      )}

{showCustomerLogin && (
  <div
    className="modal-backdrop"
    onClick={() => setShowCustomerLogin(false)}
  >
    <form
      className="modal"
      onSubmit={customerMode === 'register' ? customerSignUp : customerSignIn}
      onClick={e => e.stopPropagation()}
    >
      <button
        type="button"
        className="modal-close"
        onClick={() => setShowCustomerLogin(false)}
      >
        <X />
      </button>

      <span className="eyebrow">MEMBER ACCOUNT</span>
      <h2>{customerMode === 'register' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบสมาชิก'}</h2>

      {customerMode === 'register' && (
        <>
          <label>ชื่อ-นามสกุล
            <input required value={customerName}
              onChange={e => setCustomerName(e.target.value)} />
          </label>

          <label>วันเกิด
            <input required type="date" value={customerBirthDate}
              onChange={e => setCustomerBirthDate(e.target.value)} />
          </label>
        </>
      )}

      <label>อีเมล
        <input required type="email" value={customerEmail}
          onChange={e => setCustomerEmail(e.target.value)} />
      </label>

      <label>รหัสผ่าน
        <input required type="password" minLength={6}
          value={customerPassword}
          onChange={e => setCustomerPassword(e.target.value)} />
      </label>

      <button className="primary" type="submit">
        {customerMode === 'register' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}
      </button>

      <button
        type="button"
        className="text-btn"
        onClick={() => setCustomerMode(
          customerMode === 'register' ? 'login' : 'register'
        )}
      >
        {customerMode === 'register'
          ? 'มีบัญชีแล้ว? เข้าสู่ระบบ'
          : 'ยังไม่มีบัญชี? สมัครสมาชิก'}
      </button>
    </form>
  </div>
)}

      {booking && (
        <div className="modal-backdrop" onClick={() => setBooking(null)}>
          <form className="modal" onSubmit={submitBooking} onClick={e => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setBooking(null)}><X /></button>
            <span className="eyebrow">BOOK YOUR DRESS</span>
            <h2>จอง {booking.name}</h2>
            <p className="modal-price">{money(booking.price_per_day)} / วัน · มัดจำ {money(booking.deposit)}</p>
            <label>ชื่อผู้จอง
              <input required value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} />
            </label>
            <label>เบอร์โทร
              <input required type="tel" value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} />
            </label>
            <div className="form-grid">
              <label>วันเริ่มเช่า
                <input required type="date" value={customer.start} onChange={e => setCustomer({ ...customer, start: e.target.value })} />
              </label>
              <label>วันคืนชุด
                <input required type="date" value={customer.end} onChange={e => setCustomer({ ...customer, end: e.target.value })} />
              </label>
            </div>
            <label>หมายเหตุ
              <textarea value={customer.notes} onChange={e => setCustomer({ ...customer, notes: e.target.value })} />
            </label>
            <button className="primary" type="submit"><CalendarDays size={16} /> ส่งคำขอจอง</button>
            <small>ระบบจะเปิดรับคำขอจองเมื่อเชื่อมต่อส่วนประมวลผลอย่างปลอดภัยเรียบร้อย</small>
          </form>
        </div>
      )}
     {selectedImage && (
  <div
    className="modal-backdrop"
    onClick={() => setSelectedImage(null)}
    style={{ zIndex: 9999 }}
  >
    <div
      style={{
        position: 'relative',
        maxWidth: '95%',
        maxHeight: '90vh'
      }}
      onClick={e => e.stopPropagation()}
    >
      <button
        className="modal-close"
        onClick={() => setSelectedImage(null)}
      >
        <X />
      </button>

      <img
        src={selectedImage}
        alt="รูปชุดขนาดใหญ่"
        style={{
          maxWidth: '100%',
          maxHeight: '85vh',
          objectFit: 'contain',
          borderRadius: '12px'
        }}
      />
    </div>
  </div>
)}
      {notice && (
        <div className="toast" onClick={() => setNotice('')}>
          {notice} <X size={15} />
        </div>
      )}
    </div>
  );
}

