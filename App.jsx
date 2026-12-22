
import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';
import {
  Heart, Menu, X, Plus, LogIn, LogOut, Upload,
  Trash2, CalendarDays, Pencil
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


const emptyCustomer = {
  name: '',
  phone: '',
  start: '',
  end: '',
  startTime: '',
  endTime: '',
  notes: '',
  deliveryMethod: '',
  deliveryZone: ''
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

  const [customerProfile, setCustomerProfile] = useState(null);
  const [customerRewards, setCustomerRewards] = useState(null);
  const [loadingCustomerProfile, setLoadingCustomerProfile] = useState(false);

  const [notice, setNotice] = useState('');

  const [booking, setBooking] = useState(null);
  const [customer, setCustomer] = useState(emptyCustomer);
const [paymentSlip, setPaymentSlip] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
const [adminView, setAdminView] = useState('products');
  const [newProduct, setNewProduct] = useState(emptyProduct);
  const [files, setFiles] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [rentalBookings, setRentalBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  const [showCustomerLogin, setShowCustomerLogin] = useState(false);
  const [customerMode, setCustomerMode] = useState('login');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPassword, setCustomerPassword] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerBirthDate, setCustomerBirthDate] = useState('');

  // โหลดสินค้าและรูปภาพ
  async function loadProducts() {
    if (!supabase) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const rows = data || [];
      setProducts(rows);

      if (rows.length) {
        const { data: pics, error: picError } = await supabase
          .from('product_images')
          .select('*')
          .in('product_id', rows.map(p => p.id))
          .order('sort_order');

        if (picError) throw picError;

        const map = {};
        (pics || []).forEach(p => {
          (map[p.product_id] ||= []).push(p.image_url);
        });

        setPhotos(map);
      } else {
        setPhotos({});
      }
    } catch (error) {
      setNotice('โหลดสินค้าไม่สำเร็จ: ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  // ตรวจสอบสิทธิ์เจ้าของร้าน
  async function checkAdmin(user) {
    if (!user || !supabase) {
      setAdmin(false);
      return false;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (error) throw error;

      const isAdmin = data?.role === 'admin';
      setAdmin(isAdmin);
      return isAdmin;
    } catch (error) {
      setAdmin(false);
      setNotice('ตรวจสอบสิทธิ์ไม่สำเร็จ: ' + error.message);
      return false;
    }
  }

  // โหลดข้อมูลสมาชิก
  async function loadCustomerData(userId) {
    if (!supabase || !userId) return;

    setLoadingCustomerProfile(true);

    try {
      const { data: profile, error: profileError } = await supabase
        .from('customer_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (profileError) throw profileError;

      const { data: rewards, error: rewardsError } = await supabase
        .from('customer_rewards')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (rewardsError) throw rewardsError;

      setCustomerProfile(profile);
      setCustomerRewards(rewards);
    } catch (error) {
      setNotice('โหลดข้อมูลสมาชิกไม่สำเร็จ: ' + error.message);
    } finally {
      setLoadingCustomerProfile(false);
    }
  }

  // เริ่มต้นระบบและตรวจสอบการเข้าสู่ระบบ
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    loadProducts();

    async function initializeSession() {
      const { data, error } = await supabase.auth.getSession();

      if (error || !active) return;

      const currentSession = data.session;
      setSession(currentSession);

      if (currentSession?.user) {
        const isAdmin = await checkAdmin(currentSession.user);

        if (active && !isAdmin) {
          await loadCustomerData(currentSession.user.id);
        }
      } else {
        setAdmin(false);
      }
    }

    initializeSession();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        setSession(newSession);
        setAdmin(false);

        if (!newSession) {
          setCustomerProfile(null);
          setCustomerRewards(null);
        }

        if (event === 'PASSWORD_RECOVERY') {
          setResetMode(true);
        }

        // เรียก Supabase หลัง callback ทำงานเสร็จ
        setTimeout(async () => {
          if (!active) return;

          if (newSession?.user) {
            const isAdmin = await checkAdmin(newSession.user);

            if (active && !isAdmin) {
              await loadCustomerData(newSession.user.id);
            }
          } else if (active) {
            setAdmin(false);
          }
        }, 0);
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // โหลดรายการจองเมื่อเจ้าของร้านเข้าสู่ระบบ
  useEffect(() => {
    if (session && admin) {
      loadRentalBookings();
    } else {
      setRentalBookings([]);
    }
  }, [session, admin]);

  // เข้าสู่ระบบเจ้าของร้าน
  async function signIn(e) {
    e.preventDefault();
    setNotice('');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice('เข้าสู่ระบบแล้ว');
      setShowLogin(false);
      setPassword('');
    }
  }

  // ส่งลิงก์ตั้งรหัสผ่านใหม่
  async function sendResetEmail() {
    setNotice('');

    if (!email) {
      setNotice('กรุณากรอกอีเมลก่อน');
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin
    });

    setNotice(
      error
        ? error.message
        : 'ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลแล้ว'
    );
  }

  // ตั้งรหัสผ่านใหม่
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

  // สมัครสมาชิก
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
    setCustomerPassword('');
  }

  // เข้าสู่ระบบลูกค้า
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
    setCustomerPassword('');
  }

  // ออกจากระบบ
  async function signOut() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      setNotice(error.message);
      return;
    }

    setNotice('ออกจากระบบแล้ว');
  }

  // โหลดรายการจองสำหรับเจ้าของร้าน
  async function loadRentalBookings() {
    if (!supabase || !session || !admin) return;

    setLoadingBookings(true);

    try {
      const { data, error } = await supabase
        .from('rental_bookings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      setRentalBookings(data || []);
    } catch (error) {
      setNotice('โหลดรายการจองไม่สำเร็จ: ' + error.message);
    } finally {
      setLoadingBookings(false);
    }
  }
async function updateBookingStatus(bookingId, newStatus) {
  if (!supabase) return;

  const { error } = await supabase.rpc(
    'admin_update_rental_booking',
    {
      p_booking_id: bookingId,
      p_new_status: newStatus
    }
  );

  if (error) {
    setNotice('เปลี่ยนสถานะไม่สำเร็จ: ' + error.message);
    return;
  }

  setNotice('เปลี่ยนสถานะสำเร็จ');
  await loadRentalBookings();
}
  // ฟอร์มสินค้า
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

  // อัปโหลดรูปภาพสินค้า
  async function uploadPhotos(productId, selectedFiles) {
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
    }
  }

  // เพิ่มหรือแก้ไขสินค้า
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

      const wasEditing = Boolean(editingId);

      resetForm();
      await loadProducts();

      setNotice(
        wasEditing
          ? 'แก้ไขสินค้าเรียบร้อยแล้ว'
          : 'เพิ่มชุดเรียบร้อยแล้ว'
      );
    } catch (error) {
      setNotice('บันทึกสินค้าไม่สำเร็จ: ' + error.message);
    } finally {
      setSaving(false);
    }
  }

  // ลบสินค้า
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
      setNotice('ลบสินค้าไม่สำเร็จ: ' + error.message);
    }
  }

  // ส่งคำขอจอง
  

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


async function submitBooking(e) {
  e.preventDefault();

  if (!supabase || !booking || saving) return;

  if (!customer.name.trim() || !customer.phone.trim()) {
    setNotice('กรุณากรอกชื่อและเบอร์โทรศัพท์');
    return;
  }

  if (!customer.start || !customer.end) {
    setNotice('กรุณาเลือกวันเริ่มเช่าและวันคืนชุด');
    return;
  }

  if (customer.end < customer.start) {
    setNotice('วันคืนชุดต้องไม่ก่อนวันเริ่มเช่า');
    return;
  }

  
if (
  customer.start === customer.end &&
  customer.endTime <= customer.startTime
) {
  setNotice('เวลาคืนชุดต้องอยู่หลังเวลาเริ่มเช่า');
  return;
}

  if (!customer.deliveryMethod) {
    setNotice('กรุณาเลือกวิธีรับชุด');
    return;
  }

  const needsZone =
    customer.deliveryMethod === 'shop_delivery' ||
    customer.deliveryMethod === 'shop_roundtrip';

  if (needsZone && !customer.deliveryZone) {
    setNotice('กรุณาเลือกพื้นที่จัดส่ง');
    return;
  }

  let deliveryFee = 0;

  if (customer.deliveryMethod === 'shop_delivery') {
    deliveryFee =
      customer.deliveryZone === 'หลังมอ' ? 15 :
      customer.deliveryZone === 'กังสดาล' ? 20 : 0;
  }

  if (customer.deliveryMethod === 'shop_roundtrip') {
    deliveryFee =
      customer.deliveryZone === 'หลังมอ' ? 25 :
      customer.deliveryZone === 'กังสดาล' ? 35 : 0;
  }

  setSaving(true);

  try {
  const { data: { session }, error: sessionError } =
  await supabase.auth.getSession();

if (sessionError) throw sessionError;

const user = session?.user ?? null;
    const { error } = await supabase
      .from('rental_bookings')
      .insert({
        customer_id: user?.id || null,
        product_id: String(booking.id),
        product_name: booking.name,
        customer_name: customer.name.trim(),
        phone: customer.phone.trim(),
        
start_date: customer.start,
end_date: customer.end,
start_time: customer.startTime,
end_time: customer.endTime,

        notes: customer.notes || '',
        price_per_day: Number(booking.price_per_day || 0),
        deposit: Number(booking.deposit || 0),
        status: 'pending',
        payment_status: 'pending',
        delivery_method: customer.deliveryMethod,
        delivery_zone: needsZone ? customer.deliveryZone : null,
        delivery_fee: deliveryFee
      });

    if (error) throw error;

    setNotice(
      'ส่งคำขอจองสำเร็จแล้ว ค่าจัดส่ง ' +
      deliveryFee +
      ' บาท กรุณารอร้านตรวจสอบคิวและติดต่อกลับ'
    );

    setBooking(null);
    setCustomer(emptyCustomer);

  } catch (error) {
    setNotice('ส่งคำขอจองไม่สำเร็จ: ' + error.message);
  } finally {
    setSaving(false);
  }
}

  if (resetMode) {
    return (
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
  }

  return (
    <div>
      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-mark">♡</span>
          <span>
            Herglamforrent<span className="brand-small">.kkc</span>
          </span>
        </a>

        <nav>
          <a href="#collection">ชุดเช่าทั้งหมด</a>
          <a href="#how">วิธีเช่า</a>
          <a href="#contact">ติดต่อร้าน</a>
        </nav>

        <div className="head-actions">
          {session && admin && (
       <button onClick={() => {
  setAdminView('products');
  setMenuOpen(false);
  setTimeout(() => {
    document.getElementById('admin')?.scrollIntoView({
      behavior: 'smooth'
    });
  }, 100);
}}>
  จัดการร้าน
</button>
          )}

          <button
            className="icon-btn"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="เมนู"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>
{menuOpen && (
  <div className="mobile-menu">
    <a href="#collection" onClick={() => setMenuOpen(false)}>
      ชุดเช่าทั้งหมด
    </a>

    <a href="#how" onClick={() => setMenuOpen(false)}>
      วิธีเช่า
    </a>

    <a href="#contact" onClick={() => setMenuOpen(false)}>
      ติดต่อร้าน
    </a>

    {session && admin && (
      <>
        <div className="menu-divider" />
        <p className="menu-title">จัดการร้าน</p>

        <button
          className="outline"
          onClick={() => {
            setAdminView('products');
            setMenuOpen(false);
            setTimeout(() => {
              document.getElementById('admin')?.scrollIntoView({
                behavior: 'smooth'
              });
            }, 100);
          }}
        >
          <Pencil size={16} />
          จัดการสินค้า
        </button>

        <button
          className="outline"
          onClick={() => {
            setAdminView('bookings');
            setMenuOpen(false);
            setTimeout(() => {
              document.getElementById('admin-bookings')?.scrollIntoView({
                behavior: 'smooth'
              });
            }, 100);
          }}
        >
          <CalendarDays size={16} />
          รายการจองของลูกค้า
          ({rentalBookings.length})
        </button>

        <button className="outline" onClick={signOut}>
          <LogOut size={16} />
          ออกจากระบบ
        </button>
      </>
    )}

    {!admin && (
      <>
        <button
          className="outline"
          onClick={() => {
            setShowLogin(true);
            setMenuOpen(false);
          }}
        >
          <LogIn size={16} />
          เข้าสู่ระบบเจ้าของร้าน
        </button>

        <button
          className="outline"
          onClick={() => {
            setShowCustomerLogin(true);
            setCustomerMode('login');
            setMenuOpen(false);
          }}
        >
          <LogIn size={16} />
          เข้าสู่ระบบลูกค้า / สมัครสมาชิก
        </button>
      </>
    )}

    {session && !admin && (
      <button
        className="outline"
        onClick={() => {
          setMenuOpen(false);
          document.getElementById('customer-profile')?.scrollIntoView({
            behavior: 'smooth'
          });
        }}
      >
        โปรไฟล์สมาชิก
      </button>
    )}
  </div>
)}
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">DRESS RENTAL • THAILAND</span>
          <h1>
            สวยในวันพิเศษ<br />
            <em>ในแบบที่เป็นคุณ</em>
          </h1>
          <p>เลือกชุดที่ใช่ เติมความมั่นใจให้ทุกโมเมนต์พิเศษของคุณ</p>
          <a className="primary" href="#collection">
            เลือกชมชุดเลย <Heart size={16} />
          </a>
          <div className="hero-note">
            ♡ คัดสรรชุดสวยสำหรับวันสำคัญของคุณ
          </div>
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
          <div>
            <b>01</b>
            <h3>เลือกชุดที่ชอบ</h3>
            <p>เลือกดูแบบและรายละเอียดชุดที่ถูกใจ</p>
          </div>
          <div>
            <b>02</b>
            <h3>แจ้งวันใช้งาน</h3>
            <p>กรอกข้อมูลติดต่อและวันที่ต้องการเช่า</p>
          </div>
          <div>
            <b>03</b>
            <h3>รอยืนยันจากร้าน</h3>
            <p>ร้านติดต่อกลับเพื่อยืนยันการจอง</p>
          </div>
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

        {loading ? (
          <p className="empty">กำลังโหลดชุดสวย ๆ ...</p>
        ) : products.length ? (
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
                      />
                    ) : (
                      <div className="photo-placeholder">
                        ♡<small>รูปชุดของคุณ</small>
                      </div>
                    )}

                    <span className="photo-count">
                      {images.length} รูป
                    </span>
                  </div>

                  <div className="product-info">
                    <h3>{p.name}</h3>
                    <p>{p.description}</p>

                    <div className="product-meta">
                      {p.size && <span>ไซซ์ {p.size}</span>}
                      {p.color && <span>{p.color}</span>}
                    </div>

                    <div className="price-row">
                      <strong>
                        {money(p.price_per_day)}
                        <small> / วัน</small>
                      </strong>

                      <button
                        className="primary mini"
                        onClick={() => {
                          setBooking(p);
                          setCustomer(emptyCustomer);
                        }}
                      >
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

      {/* หน้าจัดการร้าน */}
    {/* หน้าจัดการร้าน */}
{session && admin && adminView === 'products' && (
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
        <label>
          ชื่อชุด
          <input
            required
            value={newProduct.name}
            onChange={e => setNewProduct({
              ...newProduct,
              name: e.target.value
            })}
          />
        </label>

        <label>
          ราคาเช่าต่อวัน (บาท)
          <input
            required
            type="number"
            min="0"
            value={newProduct.price_per_day}
            onChange={e => setNewProduct({
              ...newProduct,
              price_per_day: e.target.value
            })}
          />
        </label>

        <label>
          เงินมัดจำ (บาท)
          <input
            type="number"
            min="0"
            value={newProduct.deposit}
            onChange={e => setNewProduct({
              ...newProduct,
              deposit: e.target.value
            })}
          />
        </label>

        <label>
          ไซซ์
          <input
            value={newProduct.size}
            onChange={e => setNewProduct({
              ...newProduct,
              size: e.target.value
            })}
          />
        </label>

        <label>
          สี
          <input
            value={newProduct.color}
            onChange={e => setNewProduct({
              ...newProduct,
              color: e.target.value
            })}
          />
        </label>

        <label className="wide">
          รายละเอียด
          <textarea
            value={newProduct.description}
            onChange={e => setNewProduct({
              ...newProduct,
              description: e.target.value
            })}
          />
        </label>

        <label className="wide upload-label">
          <Upload size={18} /> เลือกรูปชุดหลายรูป
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={e => setFiles(Array.from(e.target.files || []))}
          />
          <small>
            {files.length
              ? `เลือกรูปใหม่ ${files.length} รูป`
              : 'กดเพื่อเลือกรูปจากมือถือ'}
          </small>
        </label>
      </div>

      <button className="primary" type="submit" disabled={saving}>
        {saving
          ? 'กำลังบันทึก...'
          : editingId
            ? 'บันทึกการแก้ไข'
            : <><Plus size={16} /> เพิ่มชุด</>}
      </button>

      {editingId && (
        <button type="button" className="outline" onClick={resetForm}>
          ยกเลิกการแก้ไข
        </button>
      )}
    </form>

    <div className="admin-products">
      <h3>รายการสินค้า ({products.length})</h3>

      {products.map(p => (
        <div className="admin-product-row" key={p.id}>
          <strong>{p.name}</strong>
          <span>{money(p.price_per_day)} / วัน</span>

          <button
            className="outline small"
            type="button"
            onClick={() => startEdit(p)}
          >
            <Pencil size={15} /> แก้ไข
          </button>

          <button
            className="outline small"
            type="button"
            onClick={() => deleteProduct(p)}
          >
            <Trash2 size={15} /> ลบ
          </button>
        </div>
      ))}
    </div>
  </section>
)}

{/* หน้าแยกรายการจองของลูกค้า */}
{session && admin && adminView === 'bookings' && (
  <section className="admin booking-page" id="admin-bookings">
    <div className="section-heading">
      <div>
        <span className="eyebrow">CUSTOMER BOOKINGS</span>
        <h2>รายการจองของลูกค้า</h2>
        <p>ตรวจสอบคำขอจองและข้อมูลการติดต่อของลูกค้า</p>
      </div>

      <button className="outline small" onClick={signOut}>
        <LogOut size={15} /> ออกจากระบบ
      </button>
    </div>

    <button
      className="outline"
      type="button"
      onClick={loadRentalBookings}
      disabled={loadingBookings}
    >
      <CalendarDays size={16} />
      {loadingBookings ? 'กำลังโหลด...' : 'รีเฟรชรายการจอง'}
    </button>

    <div className="booking-summary">
      <div className="booking-stat">
        <span>การจองทั้งหมด</span>
        <strong>{rentalBookings.length}</strong>
      </div>

      <div className="booking-stat">
        <span>รอยืนยัน</span>
        <strong>
          {rentalBookings.filter(item => item.status === 'pending').length}
        </strong>
      </div>

      <div className="booking-stat">
        <span>ยืนยันแล้ว</span>
        <strong>
          {rentalBookings.filter(item => item.status === 'confirmed').length}
        </strong>
      </div>
    </div>

    {loadingBookings ? (
      <p className="empty">กำลังโหลดรายการจอง...</p>
    ) : rentalBookings.length === 0 ? (
      <div className="empty">
        <span>♡</span>
        <h3>ยังไม่มีรายการจอง</h3>
        <p>เมื่อมีลูกค้าส่งคำขอจอง รายการจะแสดงที่หน้านี้</p>
      </div>
    ) : (
      <div className="booking-list">
        {rentalBookings.map(item => (
          <article className="booking-card" key={item.id}>
            <div className="booking-card-head">
              <h3>{item.product_name}</h3>
              <span className={`booking-status ${item.status}`}>
                {item.status === 'pending'
                  ? 'รอยืนยัน'
                  : item.status === 'confirmed'
                    ? 'ยืนยันแล้ว'
                    : item.status}
              </span>
            </div>

            <div className="booking-details">
              <div className="booking-actions">
  {item.status === 'pending' && (
    <button
      type="button"
      onClick={() => updateBookingStatus(item.id, 'confirmed')}
    >
      ยืนยันการจอง
    </button>
  )}

  {item.status === 'confirmed' && (
    <button
      type="button"
      onClick={() => updateBookingStatus(item.id, 'completed')}
    >
      เช่าสำเร็จ
    </button>
  )}
</div>
              <p><b>ลูกค้า:</b> {item.customer_name}</p>
              <p><b>เบอร์โทร:</b> {item.phone}</p>
              <p><b>วันเริ่มเช่า:</b> {item.start_date}</p>
              <p><b>วันคืนชุด:</b> {item.end_date}</p>
              <p><b>ราคาเช่าต่อวัน:</b> {money(item.price_per_day)}</p>
              <p><b>เงินมัดจำ:</b> {money(item.deposit)}</p>
              <p><b>หมายเหตุ:</b> {item.notes || '-'}</p>
            </div>
          </article>
        ))}
      </div>
    )}
  </section>
)}

      {/* โปรไฟล์ลูกค้า */}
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
              <p>
                ชื่อ: {customerProfile?.full_name || 'ยังไม่มีข้อมูล'}
              </p>
              <p>
                วันเกิด: {customerProfile?.birth_date || 'ยังไม่มีข้อมูล'}
              </p>

              <h3>คะแนนสะสม</h3>
              <p>แต้มปัจจุบัน: {customerRewards?.points ?? 0} แต้ม</p>
              <p>
                จำนวนครั้งที่เช่าสำเร็จ:{' '}
                {customerRewards?.completed_rentals ?? 0} ครั้ง
              </p>
            </div>
          )}
        </section>
      )}

      <footer>
        <a className="brand" href="#">
          <span className="brand-mark">♡</span>
          Herglamforrent.kkc
        </a>
        <p>Made with love ♡</p>
        <button className="text-btn" onClick={() => setShowLogin(true)}>
          เข้าสู่ระบบเจ้าของร้าน
        </button>
      </footer>

      {/* หน้าล็อกอินเจ้าของร้าน */}
      {showLogin && (
        <div className="modal-backdrop" onClick={() => setShowLogin(false)}>
          <form
            className="modal"
            onSubmit={signIn}
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowLogin(false)}
            >
              <X />
            </button>

            <span className="eyebrow">OWNER LOGIN</span>
            <h2>เข้าสู่ระบบเจ้าของร้าน</h2>

            <label>
              อีเมล
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </label>

            <label>
              รหัสผ่าน
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </label>

            <button
              type="button"
              className="text-btn"
              onClick={sendResetEmail}
            >
              ลืมรหัสผ่าน? ส่งลิงก์ตั้งรหัสผ่านใหม่
            </button>

            <button className="primary" type="submit">
              เข้าสู่ระบบ
            </button>
          </form>
        </div>
      )}

      {/* หน้าสมัครสมาชิกและล็อกอินลูกค้า */}
      {showCustomerLogin && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCustomerLogin(false)}
        >
          <form
            className="modal"
            onSubmit={
              customerMode === 'register'
                ? customerSignUp
                : customerSignIn
            }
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

            <h2>
              {customerMode === 'register'
                ? 'สมัครสมาชิก'
                : 'เข้าสู่ระบบสมาชิก'}
            </h2>

            {customerMode === 'register' && (
              <>
                <label>
                  ชื่อ-นามสกุล
                  <input
                    required
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                  />
                </label>

                <label>
                  วันเกิด
                  <input
                    required
                    type="date"
                    value={customerBirthDate}
                    onChange={e => setCustomerBirthDate(e.target.value)}
                  />
                </label>
              </>
            )}

            <label>
              อีเมล
              <input
                required
                type="email"
                value={customerEmail}
                onChange={e => setCustomerEmail(e.target.value)}
              />
            </label>

            <label>
              รหัสผ่าน
              <input
                required
                type="password"
                minLength={6}
                value={customerPassword}
                onChange={e => setCustomerPassword(e.target.value)}
              />
            </label>

            <button className="primary" type="submit">
              {customerMode === 'register'
                ? 'สมัครสมาชิก'
                : 'เข้าสู่ระบบ'}
            </button>

            <button
              type="button"
              className="text-btn"
              onClick={() =>
                setCustomerMode(
                  customerMode === 'register' ? 'login' : 'register'
                )
              }
            >
              {customerMode === 'register'
                ? 'มีบัญชีแล้ว? เข้าสู่ระบบ'
                : 'ยังไม่มีบัญชี? สมัครสมาชิก'}
            </button>
          </form>
        </div>
      )}

      {/* หน้าต่างจองชุด */}
      {booking && (
        <div className="modal-backdrop" onClick={() => setBooking(null)}>
          <form
            className="modal"
            onSubmit={submitBooking}
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setBooking(null)}
            >
              <X />
            </button>

            <span className="eyebrow">BOOK YOUR DRESS</span>
            <h2>จอง {booking.name}</h2>

            <p className="modal-price">
              {money(booking.price_per_day)} / วัน ·
              มัดจำ {money(booking.deposit)}
            </p>

            <label>
              ชื่อผู้จอง
              <input
                required
                value={customer.name}
                onChange={e =>
                  setCustomer({ ...customer, name: e.target.value })
                }
              />
            </label>

            <label>
              เบอร์โทร
              <input
                required
                type="tel"
                value={customer.phone}
                onChange={e =>
                  setCustomer({ ...customer, phone: e.target.value })
                }
              />
            </label>

            <div className="form-grid">
              <label>
                วันเริ่มเช่า
                <input
                  required
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={customer.start}
                  onChange={e =>
                    setCustomer({ ...customer, start: e.target.value })
                  }
                />
              </label>

              <label>
                วันคืนชุด
                <input
                  required
                  type="date"
                  min={customer.start || new Date().toISOString().slice(0, 10)}
                  value={customer.end}
                  onChange={e =>
                    setCustomer({ ...customer, end: e.target.value })
                  }
                />
              </label>
            </div>
            
            <div className="form-grid">
              <label>
                เวลาเริ่มเช่า
                <input
                  required
                  type="time"
                  value={customer.startTime}
                  onChange={e =>
                    setCustomer({
                      ...customer,
                      startTime: e.target.value
                    })
                  }
                />
              </label>

              <label>
                เวลาคืนชุด
                <input
                  required
                  type="time"
                  value={customer.endTime}
                  onChange={e =>
                    setCustomer({
                      ...customer,
                      endTime: e.target.value
                    })
                  }
                />
              </label>
            </div>

            <label>
              วิธีรับชุด
              <select
                required
                value={customer.deliveryMethod}
                onChange={e =>
                  setCustomer({
                    ...customer,
                    deliveryMethod: e.target.value,
                    deliveryZone: ''
                  })
                }
              >
                <option value="">-- เลือกวิธีรับชุด --</option>
                <option value="pickup">รับเองที่ร้าน (ฟรี)</option>
                <option value="grab">เรียก Grab เอง (ลูกค้าจ่าย Grab)</option>
                <option value="shop_delivery">ร้านไปส่ง</option>
                <option value="shop_roundtrip">ร้านไปส่งและรับคืน</option>
              </select>
            </label>

            {(customer.deliveryMethod === 'shop_delivery' ||
              customer.deliveryMethod === 'shop_roundtrip') && (
              <label>
                พื้นที่จัดส่ง
                <select
                  required
                  value={customer.deliveryZone}
                  onChange={e =>
                    setCustomer({
                      ...customer,
                      deliveryZone: e.target.value
                    })
                  }
                >
                  <option value="">-- เลือกพื้นที่ --</option>
                  <option value="หลังมอ">หลังมอ</option>
                  <option value="กังสดาล">กังสดาล</option>
                </select>
              </label>
            )}

            {customer.deliveryMethod && (
              <p>
                ค่าจัดส่ง: {
                  customer.deliveryMethod === 'pickup' ? 'ฟรี' :
                  customer.deliveryMethod === 'grab' ? 'ลูกค้าจ่าย Grab เอง' :
                  customer.deliveryMethod === 'shop_delivery'
                    ? customer.deliveryZone === 'หลังมอ' ? '15 บาท'
                    : customer.deliveryZone === 'กังสดาล' ? '20 บาท'
                    : 'กรุณาเลือกพื้นที่'
                  : customer.deliveryMethod === 'shop_roundtrip'
                    ? customer.deliveryZone === 'หลังมอ' ? '25 บาท'
                    : customer.deliveryZone === 'กังสดาล' ? '35 บาท'
                    : 'กรุณาเลือกพื้นที่'
                  : ''
                }
              </p>
            )}


            <label>
              หมายเหตุ
              <textarea
                value={customer.notes}
                onChange={e =>
                  setCustomer({ ...customer, notes: e.target.value })
                }
              />
            </label>

            <button className="primary" type="submit" disabled={saving}>
              <CalendarDays size={16} />
              {saving ? 'กำลังส่งคำขอ...' : 'ส่งคำขอจอง'}
            </button>

            <small>
              การส่งคำขอจองยังไม่ถือว่าได้รับการยืนยัน
              กรุณารอร้านติดต่อกลับ
            </small>
          </form>
        </div>
      )}

      {/* แสดงรูปภาพขนาดใหญ่ */}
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
