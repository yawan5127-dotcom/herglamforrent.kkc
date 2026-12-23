import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';
import {
  Heart, Menu, X, Plus, LogIn, LogOut, Upload, Trash2,
  CalendarDays, Pencil, Bell, FileCheck, CreditCard, RefreshCw
} from 'lucide-react';
const VAPID_PUBLIC_KEY =
  'BOUkzgEGgN3h7P5-kz7mg1I5E1v6PeNocaZ3FhLGXgKTKNBVFFi9o_UrQyBPmyhjjRnrYtQqWW23bgjvV9EhN3w';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  return Uint8Array.from(rawData, char => char.charCodeAt(0));
}
const money = n => `฿${Number(n || 0).toLocaleString('th-TH')}`;
const BUCKET = 'rental-private';
function nextDay(dateString) {
  if (!dateString) return '';
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day + 1);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
const emptyProduct = {
  name: '', description: '', price_per_day: '', deposit: '', size: '', color: ''
};

const emptyCustomer = {
  name: '', phone: '', start: '', end: '', startTime: '', endTime: '',
  notes: '', deliveryMethod: '', deliveryZone: ''
};

const statusText = status => ({
  pending: 'รอตรวจสอบคิว',
  confirmed: 'ร้านอนุมัติ / รอชำระเงิน',
  completed: 'เช่าสำเร็จ',
  declined: 'ร้านปฏิเสธ',
  cancelled: 'ยกเลิก'
}[status] || status || '-');

const paymentText = status => ({
  pending: 'ยังไม่ส่งสลิป',
  submitted: 'ส่งสลิปแล้ว / รอตรวจสอบ',
  verified: 'ตรวจสอบยอดแล้ว',
  rejected: 'สลิปไม่ถูกต้อง'
}[status] || status || '-');

const verificationText = status => ({
  not_required: 'ยังไม่ต้องส่งเอกสาร',
  pending: 'ยังไม่ส่งเอกสาร',
  submitted: 'ส่งเอกสารแล้ว / รอตรวจสอบ',
  verified: 'ตรวจสอบเอกสารแล้ว',
  rejected: 'เอกสารไม่ผ่าน'
}[status] || status || '-');

export default function App() {
  const [products, setProducts] = useState([]);
  const [photos, setPhotos] = useState({});
  const [selectedImage, setSelectedImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const copyAccessToken = async () => {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    alert('ไม่พบ Access Token กรุณาเข้าสู่ระบบใหม่');
    return;
  }

  await navigator.clipboard.writeText(data.session.access_token);
  alert('คัดลอก Access Token แล้ว');
};
  const [admin, setAdmin] = useState(false);

  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [customerProfile, setCustomerProfile] = useState(null);
  const [customerRewards, setCustomerRewards] = useState(null);
  const [customerBookings, setCustomerBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const unreadNotifications = notifications.filter(n => !n.is_read).length;
  const [loadingCustomerProfile, setLoadingCustomerProfile] = useState(false);

  const [notice, setNotice] = useState('');
  const [booking, setBooking] = useState(null);
  const [customer, setCustomer] = useState(emptyCustomer);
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

  const [uploadingFor, setUploadingFor] = useState('');
  const [slipFiles, setSlipFiles] = useState({});
  const [igFiles, setIgFiles] = useState({});
const [fbFiles, setFbFiles] = useState({});
const [pushBusy, setPushBusy] = useState(false);
const [pushEnabled, setPushEnabled] = useState(false);
  const [totalInputs, setTotalInputs] = useState({});
  const [adminNotes, setAdminNotes] = useState({});
  async function enablePushNotifications() {
  if (!session?.user) {
    alert('กรุณาเข้าสู่ระบบก่อนเปิดแจ้งเตือน');
    return;
  }

  if (
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    alert('อุปกรณ์หรือเบราว์เซอร์นี้ยังไม่รองรับ Push Notification');
    return;
  }

  setPushBusy(true);

  try {
    const permission = await Notification.requestPermission();

    if (permission !== 'granted') {
      throw new Error('กรุณาอนุญาตการแจ้งเตือนในการตั้งค่าเบราว์เซอร์');
    }

    const registration = await navigator.serviceWorker.ready;

    let subscription =
      await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey:
          urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const { error } = await supabase
      .from('push_subscriptions')
      .upsert(
        {
          user_id: session.user.id,
          endpoint: subscription.endpoint,
          subscription: subscription.toJSON(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'endpoint' }
      );

    if (error) throw error;

    setPushEnabled(true);
    alert('เปิดรับการแจ้งเตือนสำเร็จแล้ว');
  } catch (error) {
    console.error('Push subscription error:', error);
    alert(error.message || 'เปิดแจ้งเตือนไม่สำเร็จ');
  } finally {
    setPushBusy(false);
  }
}
async function disablePushNotifications() {
  if (!session?.user) return;

  setPushBusy(true);

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      const endpoint = subscription.endpoint;

      const { error } = await supabase
        .from('push_subscriptions')
        .delete()
        .eq('user_id', session.user.id)
        .eq('endpoint', endpoint);

      if (error) throw error;

      await subscription.unsubscribe();
    }

    setPushEnabled(false);
    alert('ปิดการแจ้งเตือนในโทรศัพท์แล้ว');
  } catch (error) {
    console.error('Disable push error:', error);
    alert(error.message || 'ปิดการแจ้งเตือนไม่สำเร็จ');
  } finally {
    setPushBusy(false);
  }
}
    
  function notify(message) {
    setNotice(message);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function loadProducts() {
    if (!supabase) { setLoading(false); return; }
    try {
      const { data, error } = await supabase.from('products').select('*')
        .eq('is_active', true).order('created_at', { ascending: false });
      if (error) throw error;
      const rows = data || [];
      setProducts(rows);
      if (!rows.length) { setPhotos({}); return; }
      const { data: pics, error: picError } = await supabase.from('product_images')
        .select('*').in('product_id', rows.map(p => p.id)).order('sort_order');
      if (picError) throw picError;
      const map = {};
      (pics || []).forEach(p => { (map[p.product_id] ||= []).push(p.image_url); });
      setPhotos(map);
    } catch (e) { notify('โหลดสินค้าไม่สำเร็จ: ' + e.message); }
    finally { setLoading(false); }
  }

  async function checkAdmin(user) {
    if (!user || !supabase) { setAdmin(false); return false; }
    try {
      const { data, error } = await supabase.from('profiles').select('role')
        .eq('id', user.id).maybeSingle();
      if (error) throw error;
      const yes = data?.role === 'admin';
      setAdmin(yes);
      return yes;
    } catch (e) {
      setAdmin(false);
      notify('ตรวจสอบสิทธิ์ไม่สำเร็จ: ' + e.message);
      return false;
    }
  }

  async function loadNotifications(userId) {
    if (!supabase || !userId) {
      setNotifications([]);
      return;
    }

    const { data, error } = await supabase.from('rental_notifications')
      .select('*')
      .eq('customer_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      console.warn('โหลดการแจ้งเตือนไม่สำเร็จ:', error.message);
      return;
    }

    setNotifications(data || []);
  }

  async function loadCustomerData(userId) {
    if (!supabase || !userId) return;
    setLoadingCustomerProfile(true);
    try {
      const [profileResult, rewardResult, bookingResult, noticeResult] = await Promise.all([
        supabase.from('customer_profiles').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('customer_rewards').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('rental_bookings').select('*').eq('customer_id', userId).order('created_at', { ascending: false }),
        supabase.from('rental_notifications').select('*').eq('customer_id', userId).order('created_at', { ascending: false }).limit(30)
      ]);
      if (profileResult.error) throw profileResult.error;
      if (rewardResult.error) throw rewardResult.error;
      setCustomerProfile(profileResult.data);
      setCustomerRewards(rewardResult.data);
      setCustomerBookings(bookingResult.error ? [] : (bookingResult.data || []));
      setNotifications(noticeResult.error ? [] : (noticeResult.data || []));
      if (bookingResult.error) console.warn('Booking history:', bookingResult.error.message);
      if (noticeResult.error) console.warn('Notifications:', noticeResult.error.message);
    } catch (e) {
      notify('โหลดข้อมูลสมาชิกไม่สำเร็จ: ' + e.message);
    } finally {
      setLoadingCustomerProfile(false);
    }
  }
    useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let active = true;
    loadProducts();
    (async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error || !active) return;
      setSession(data.session);
      if (data.session?.user) {
        const isAdmin = await checkAdmin(data.session.user);
        if (active && !isAdmin) await loadCustomerData(data.session.user.id);
      } else setAdmin(false);
    })();
    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      setAdmin(false);
      if (!newSession) {
        setCustomerProfile(null); setCustomerRewards(null);
        setCustomerBookings([]); setNotifications([]);
      }
      if (event === 'PASSWORD_RECOVERY') setResetMode(true);
      setTimeout(async () => {
        if (!active) return;
        if (newSession?.user) {
          const isAdmin = await checkAdmin(newSession.user);
          if (active && !isAdmin) await loadCustomerData(newSession.user.id);
        } else if (active) setAdmin(false);
      }, 0);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (session && admin) loadRentalBookings();
    else setRentalBookings([]);
  }, [session, admin]);

  // โหลดแจ้งเตือนและรับข้อมูลใหม่แบบ Realtime
  useEffect(() => {
    const userId = session?.user?.id;
    if (!supabase || !userId) {
      setNotifications([]);
      setShowNotifications(false);
      return;
    }

    loadNotifications(userId);
    const channel = supabase.channel(`rental-notifications-${userId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'rental_notifications',
        filter: `customer_id=eq.${userId}`
      }, () => loadNotifications(userId))
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [session?.user?.id]);

  async function signIn(e) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) notify(error.message);
    else { notify('เข้าสู่ระบบแล้ว'); setShowLogin(false); setPassword(''); }
  }

  async function sendResetEmail() {
    if (!email) return notify('กรุณากรอกอีเมลก่อน');
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    notify(error ? error.message : 'ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลแล้ว');
  }

  async function updatePassword(e) {
    e.preventDefault();
    if (newPassword.length < 8) return notify('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร');
    if (newPassword !== confirmPassword) return notify('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return notify(error.message);
    notify('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
    setResetMode(false); setNewPassword(''); setConfirmPassword('');
  }

  async function customerSignUp(e) {
    e.preventDefault();
    const { data, error } = await supabase.auth.signUp({
      email: customerEmail, password: customerPassword,
      options: { data: { full_name: customerName, birth_date: customerBirthDate } }
    });
    if (error) return notify(error.message);
    notify(data.session ? 'สมัครสมาชิกสำเร็จแล้ว' : 'สมัครสำเร็จ กรุณาตรวจสอบขั้นตอนยืนยันอีเมลตามการตั้งค่าร้าน');
    setShowCustomerLogin(false); setCustomerPassword('');
  }

  async function customerSignIn(e) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email: customerEmail, password: customerPassword });
    if (error) return notify(error.message);
    notify('เข้าสู่ระบบสมาชิกสำเร็จ'); setShowCustomerLogin(false); setCustomerPassword('');
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) return notify(error.message);
    notify('ออกจากระบบแล้ว');
  }

  async function loadRentalBookings() {
    if (!supabase || !session || !admin) return;
    setLoadingBookings(true);
    try {
      const { data, error } = await supabase.from('rental_bookings').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setRentalBookings(data || []);
      const totals = {};
      (data || []).forEach(b => { totals[b.id] = b.total_amount ?? ''; });
      setTotalInputs(totals);
    } catch (e) { notify('โหลดรายการจองไม่สำเร็จ: ' + e.message); }
    finally { setLoadingBookings(false); }
  }

  async function updateBookingStatus(bookingId, newStatus) {
    const { error } = await supabase.rpc('admin_update_rental_booking', {
      p_booking_id: bookingId, p_new_status: newStatus
    });
    if (error) return notify('เปลี่ยนสถานะไม่สำเร็จ: ' + error.message);
    notify('เปลี่ยนสถานะสำเร็จ');
    await loadRentalBookings();
  }

  async function saveBookingTotal(item) {
    const amount = Number(totalInputs[item.id]);
    if (!Number.isFinite(amount) || amount < 0) return notify('กรุณากรอกยอดชำระที่ถูกต้อง');
    const { error } = await supabase.from('rental_bookings')
      .update({ total_amount: amount }).eq('id', item.id);
    if (error) return notify('บันทึกยอดไม่สำเร็จ: ' + error.message);
    notify('บันทึกยอดชำระแล้ว');
    await loadRentalBookings();
  }

  async function verifyPayment(item, value) {
    const { error } = await supabase.from('rental_bookings')
      .update({ payment_status: value, admin_notes: adminNotes[item.id] || item.admin_notes || '' })
      .eq('id', item.id);
    if (error) return notify('อัปเดตสถานะชำระเงินไม่สำเร็จ: ' + error.message);
    notify(value === 'verified' ? 'บันทึกว่าตรวจสอบยอดแล้ว' : 'ทำเครื่องหมายว่าสลิปไม่ถูกต้องแล้ว');
    await loadRentalBookings();
  }

  async function verifyDocuments(item, value) {
    const { error } = await supabase.from('rental_bookings')
      .update({ verification_status: value, admin_notes: adminNotes[item.id] || item.admin_notes || '' })
      .eq('id', item.id);
    if (error) return notify('อัปเดตเอกสารไม่สำเร็จ: ' + error.message);
    notify('อัปเดตสถานะเอกสารแล้ว');
    await loadRentalBookings();
  }

  async function openPrivateFile(path) {
    if (!path) return notify('ยังไม่มีไฟล์แนบ');
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
    if (error) return notify('เปิดไฟล์ไม่สำเร็จ: ' + error.message);
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function uploadPrivateFile(file, bookingId, kind) {
    if (!session?.user || !file) throw new Error('กรุณาเลือกไฟล์ก่อน');
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) throw new Error('รองรับไฟล์ JPG, PNG, WEBP หรือ PDF');
    if (file.size > 10 * 1024 * 1024) throw new Error('ไฟล์ต้องมีขนาดไม่เกิน 10 MB');
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${session.user.id}/${bookingId}/${kind}-${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
    if (error) throw error;
    return path;
  }
    async function submitSlip(item) {
    const file = slipFiles[item.id];
    if (!file) return notify('กรุณาเลือกรูปสลิปก่อน');
    if (item.status !== 'confirmed') return notify('ส่งสลิปได้หลังร้านอนุมัติคำขอแล้วเท่านั้น');
    setUploadingFor(item.id);
    try {
      const path = await uploadPrivateFile(file, item.id, 'payment-slip');
      const { error } = await supabase.rpc('customer_submit_rental_payment_slip', {
        p_booking_id: item.id, p_payment_slip_path: path
      });
      if (error) throw error;
      setSlipFiles(prev => ({ ...prev, [item.id]: null }));
      notify('ส่งสลิปแล้ว กรุณารอร้านตรวจสอบยอดเงินจริง');
      await loadCustomerData(session.user.id);
    } catch (e) { notify('ส่งสลิปไม่สำเร็จ: ' + e.message); }
    finally { setUploadingFor(''); }
  }

async function submitIdentity(item) {
  const idFile = idFiles[item.id];
  const igFile = igFiles[item.id];
  const fbFile = fbFiles[item.id];

  if (!idFile || !igFile || !fbFile) {
    return notify('กรุณาแนบรูปบัตรประชาชน โปรไฟล์ Instagram และ Facebook ให้ครบ');
  }

  if (!window.confirm('ยืนยันส่งเอกสารทั้ง 3 ไฟล์ให้ร้านตรวจสอบหรือไม่? แนะนำให้ปิดเลขบัตรประชาชนก่อนส่ง')) return;

  setUploadingFor(item.id);

  try {
    const idPath = await uploadPrivateFile(idFile, item.id, 'identity-card');
    const igPath = await uploadPrivateFile(igFile, item.id, 'instagram-profile');
    const fbPath = await uploadPrivateFile(fbFile, item.id, 'facebook-profile');

    const { error } = await supabase.rpc('customer_submit_rental_documents_v2', {
      p_booking_id: item.id,
      p_id_card_path: idPath,
      p_ig_profile_path: igPath,
      p_fb_profile_path: fbPath
    });

    if (error) throw error;

    setIdFiles(prev => ({ ...prev, [item.id]: null }));
    setIgFiles(prev => ({ ...prev, [item.id]: null }));
    setFbFiles(prev => ({ ...prev, [item.id]: null }));

    notify('ส่งเอกสารทั้ง 3 ไฟล์เรียบร้อยแล้ว กรุณารอร้านตรวจสอบ');
    await loadCustomerData(session.user.id);
  } catch (e) {
    notify('ส่งเอกสารไม่สำเร็จ: ' + e.message);
  } finally {
    setUploadingFor('');
  }
}
  async function markNotificationRead(item) {
    if (!session?.user?.id || !item || item.is_read) return;
    const { error } = await supabase.from('rental_notifications')
      .update({ is_read: true }).eq('id', item.id)
      .eq('customer_id', session.user.id);
    if (error) return notify('ทำเครื่องหมายว่าอ่านแล้วไม่สำเร็จ: ' + error.message);
    setNotifications(prev => prev.map(n => n.id === item.id ? { ...n, is_read: true } : n));
  }

  async function markAllNotificationsRead() {
    if (!session?.user?.id || unreadNotifications === 0) return;
    const { error } = await supabase.from('rental_notifications')
      .update({ is_read: true }).eq('customer_id', session.user.id).eq('is_read', false);
    if (error) return notify('อ่านแจ้งเตือนทั้งหมดไม่สำเร็จ: ' + error.message);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  }

  function resetForm() {
    setNewProduct(emptyProduct);
    setFiles([]);
    setEditingId(null);
  }

  function startEdit(p) {
    setEditingId(p.id);
    setNewProduct({
      name: p.name || '', description: p.description || '',
      price_per_day: p.price_per_day ?? '', deposit: p.deposit ?? '',
      size: p.size || '', color: p.color || ''
    });
    setFiles([]);
    document.getElementById('admin')?.scrollIntoView({ behavior: 'smooth' });
  }

  async function uploadPhotos(productId, selectedFiles) {
    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${productId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, { upsert: false });
      if (uploadError) throw new Error(`รูปที่ ${i + 1}: ${uploadError.message}`);
      const { data: pub } = supabase.storage.from('product-images').getPublicUrl(path);
      const { error: rowError } = await supabase.from('product_images').insert({
        product_id: productId, image_url: pub.publicUrl, storage_path: path, sort_order: i
      });
      if (rowError) {
        await supabase.storage.from('product-images').remove([path]);
        throw new Error(rowError.message);
      }
    }
  }

  async function saveProduct(e) {
    e.preventDefault();
    if (!supabase || !admin || saving) return;
    setSaving(true);
    setNotice('');
    try {
      let productId = editingId;
      const payload = {
        ...newProduct,
        price_per_day: Number(newProduct.price_per_day),
        deposit: Number(newProduct.deposit || 0)
      };
      if (editingId) {
        const { error } = await supabase.from('products').update(payload).eq('id', editingId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from('products')
          .insert({ ...payload, is_active: true }).select().single();
        if (error) throw error;
        productId = data.id;
      }
      if (files.length) await uploadPhotos(productId, files);
      const wasEditing = Boolean(editingId);
      resetForm();
      await loadProducts();
      notify(wasEditing ? 'แก้ไขสินค้าเรียบร้อยแล้ว' : 'เพิ่มชุดเรียบร้อยแล้ว');
    } catch (e) {
      notify('บันทึกสินค้าไม่สำเร็จ: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(p) {
    if (!admin || !window.confirm(`ต้องการลบชุด "${p.name}" ใช่ไหม?`)) return;
    try {
      const { data: pics, error } = await supabase.from('product_images')
        .select('storage_path').eq('product_id', p.id);
      if (error) throw error;
      const paths = (pics || []).map(x => x.storage_path).filter(Boolean);
      if (paths.length) {
        const { error: storageError } = await supabase.storage.from('product-images').remove(paths);
        if (storageError) throw storageError;
      }
      const { error: deleteError } = await supabase.from('products').delete().eq('id', p.id);
      if (deleteError) throw deleteError;
      if (editingId === p.id) resetForm();
      await loadProducts();
      notify('ลบสินค้าเรียบร้อยแล้ว');
    } catch (e) {
      notify('ลบสินค้าไม่สำเร็จ: ' + e.message);
    }
  }
    async function submitBooking(e) {
    e.preventDefault();
    if (!supabase || !booking || saving) return;
    if (!customer.name.trim() || !customer.phone.trim()) return notify('กรุณากรอกชื่อและเบอร์โทรศัพท์');
    if (!customer.start || !customer.end) return notify('กรุณาเลือกวันเริ่มเช่าและวันคืนชุด');
    if (customer.end < customer.start) return notify('วันคืนชุดต้องไม่ก่อนวันเริ่มเช่า');
    if (!customer.startTime || !customer.endTime) return notify('กรุณาเลือกเวลาเริ่มเช่าและเวลาคืนชุด');
    if (!customer.startTime || !customer.endTime) {
  return notify('กรุณาเลือกเวลาเริ่มเช่า');
}

if (
  customer.end !== nextDay(customer.start) ||
  customer.endTime !== customer.startTime
) {
  return notify('วันคืนและเวลาคืนต้องตรงกับเงื่อนไข 24 ชั่วโมง');
}
    if (!customer.deliveryMethod) return notify('กรุณาเลือกวิธีรับชุด');

    const needsZone = ['shop_delivery', 'shop_roundtrip'].includes(customer.deliveryMethod);
    if (needsZone && !customer.deliveryZone) return notify('กรุณาเลือกพื้นที่จัดส่ง');

    let deliveryFee = 0;
    if (customer.deliveryMethod === 'shop_delivery') {
      deliveryFee = customer.deliveryZone === 'หลังมอ' ? 15 : customer.deliveryZone === 'กังสดาล' ? 20 : 0;
    }
    if (customer.deliveryMethod === 'shop_roundtrip') {
      deliveryFee = customer.deliveryZone === 'หลังมอ' ? 25 : customer.deliveryZone === 'กังสดาล' ? 35 : 0;
    }

    setSaving(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getSession();
      if (authError) throw authError;
      const user = authData.session?.user || null;

      const { error } = await supabase.from('rental_bookings').insert({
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
        verification_status: user ? 'pending' : 'not_required',
        delivery_method: customer.deliveryMethod,
        delivery_zone: needsZone ? customer.deliveryZone : null,
        delivery_fee: deliveryFee
      });

      if (error) throw error;

      setBooking(null);
      setCustomer(emptyCustomer);
      notify('ส่งคำขอจองแล้ว ค่าจัดส่ง ' + deliveryFee + ' บาท กรุณารอร้านตรวจสอบคิว');
      if (user) await loadCustomerData(user.id);
    } catch (e) {
      notify('ส่งคำขอจองไม่สำเร็จ: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  if (!supabase) return (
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

  if (resetMode) return (
    <main className="setup">
      <form className="setup-card" onSubmit={updatePassword}>
        <div className="brand-mark">♡</div>
        <h1>ตั้งรหัสผ่านใหม่</h1>
        <label>รหัสผ่านใหม่
          <input type="password" minLength={8} required value={newPassword} onChange={e => setNewPassword(e.target.value)} />
        </label>
        <label>ยืนยันรหัสผ่านใหม่
          <input type="password" minLength={8} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
        </label>
        <button className="primary" type="submit">บันทึกรหัสผ่านใหม่</button>
        {notice && <p>{notice}</p>}
      </form>
    </main>
  );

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
          {session?.user && (
  <button
    type="button"
    onClick={copyAccessToken}
    style={{
      padding: '8px',
      borderRadius: '8px',
      background: '#fce7ef',
      color: '#9d174d'
    }}
  >
    คัดลอก Token
  </button>
)}
          {session && <div style={{ position: 'relative' }}>
            <button className="icon-btn" onClick={() => setShowNotifications(v => !v)} aria-label="การแจ้งเตือน" style={{ position: 'relative' }}>
              <Bell size={19} />
              {unreadNotifications > 0 && <span style={{ position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, padding: '0 4px', borderRadius: 99, background: '#d94875', color: '#fff', fontSize: 11, display: 'grid', placeItems: 'center' }}>{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}
            </button>
            {showNotifications && <div style={{ position: 'absolute', top: 'calc(100% + 10px)', right: 0, width: 'min( min(88vw, 340px), 340px)', maxHeight: 420, overflowY: 'auto', zIndex: 1000, background: '#fff', border: '1px solid #eadde2', borderRadius: 12, boxShadow: '0 8px 28px rgba(0,0,0,.14)', padding: 12, color: '#3d3035' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong>การแจ้งเตือน</strong>
                <button type="button" className="text-btn" onClick={markAllNotificationsRead} disabled={!unreadNotifications}>อ่านทั้งหมด</button>
              </div>
              {!notifications.length ? <p style={{ margin: '14px 0 6px' }}>ยังไม่มีการแจ้งเตือน</p> : notifications.map(n => (
                <button type="button" key={n.id} onClick={() => { markNotificationRead(n); }} style={{ display: 'block', width: '100%', textAlign: 'left', border: 0, borderBottom: '1px solid #f0e7eb', padding: '10px 4px', background: n.is_read ? '#fff' : '#fff5f8', color: 'inherit', cursor: 'pointer' }}>
                  <span style={{ display: 'block', fontWeight: n.is_read ? 400 : 700 }}>{n.title || 'แจ้งเตือนจากร้าน'}</span>
                  <span style={{ display: 'block', fontSize: 13 }}>{n.message}</span>
                  <span style={{ display: 'block', fontSize: 11, opacity: .65, marginTop: 4 }}>{n.created_at ? new Date(n.created_at).toLocaleString('th-TH') : ''}{!n.is_read ? ' · ยังไม่อ่าน' : ''}</span>
                </button>
              ))}
            </div>}
            </div>}
{session && (
  <button
    type="button"
    role="switch"
    aria-checked={pushEnabled}
    aria-label="เปิดหรือปิด Push Notification"
    onClick={() => {
      if (pushBusy) return;
      if (pushEnabled) {
        disablePushNotifications();
      } else {
        enablePushNotifications();
      }
    }}
    disabled={pushBusy}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '7px 10px',
      border: '1px solid #D5B36B',
      borderRadius: 30,
      background: '#580D18',
      color: '#fff',
      cursor: pushBusy ? 'wait' : 'pointer',
      fontSize: 12,
      fontWeight: 600,
      opacity: pushBusy ? 0.6 : 1
    }}
  >
    <Bell size={16} color="#D5B36B" />
    <span>{pushEnabled ? 'เปิด' : 'ปิด'}</span>
    <span
      style={{
        width: 38,
        height: 22,
        borderRadius: 20,
        background: pushEnabled ? '#D5B36B' : '#777',
        padding: 3,
        display: 'flex',
        alignItems: 'center',
        justifyContent: pushEnabled ? 'flex-end' : 'flex-start',
        transition: 'all .2s'
      }}
    >
      <span
        style={{
          width: 16,
          height: 16,
          borderRadius: '50%',
          background: '#fff'
        }}
      />
    </span>
  </button>
)}

<button
  className="icon-btn"
  onClick={() => setMenuOpen(v => !v)}
  aria-label="เมนู"
>
  {menuOpen ? <X /> : <Menu />}
</button>
        </div>
      </header>

      {menuOpen && <div className="mobile-menu">
     <a href="#collection">ชุดเช่าทั้งหมด</a>
        <a href="#how" onClick={() => setMenuOpen(false)}>วิธีเช่า</a>
        <a href="#contact" onClick={() => setMenuOpen(false)}>ติดต่อร้าน</a>
        {session && admin ? <>
          <div className="menu-divider" />
          <p className="menu-title">จัดการร้าน</p>
          <button className="outline" onClick={() => {
  setAdminView('products');
  document.getElementById('admin')?.scrollIntoView({ behavior: 'smooth' });
}}>จัดการสินค้า</button>
          <button className="outline" onClick={() => { setAdminView('bookings'); setMenuOpen(false); }}>รายการจอง ({rentalBookings.length})</button>
          <button className="outline" onClick={signOut}><LogOut size={16} /> ออกจากระบบ</button>
        </> : <>
          <button className="outline" onClick={() => { setShowLogin(true); setMenuOpen(false); }}><LogIn size={16} /> เข้าสู่ระบบเจ้าของร้าน</button>
          {!session && <button className="outline" onClick={() => { setShowCustomerLogin(true); setCustomerMode('login'); setMenuOpen(false); }}><LogIn size={16} /> เข้าสู่ระบบลูกค้า / สมัครสมาชิก</button>}
          {session && !admin && <button className="outline" onClick={() => { setMenuOpen(false); document.getElementById('customer-profile')?.scrollIntoView({ behavior: 'smooth' }); }}>โปรไฟล์สมาชิก</button>}
        </>}
      </div>}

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
          <div className="hero-card"><div className="hanger">♡</div><span>YOUR SPECIAL DAY</span></div>
          <div className="sparkle s1">✦</div><div className="sparkle s2">✧</div>
        </div>
      </section>

      <section className="intro" id="how">
        <span className="eyebrow">A LITTLE LOVE FOR YOU</span>
        <h2>เช่าชุดง่าย ๆ ใน 3 ขั้นตอน</h2>
        <div className="steps">
          <div><b>01</b><h3>เลือกชุดที่ชอบ</h3><p>เลือกดูแบบและรายละเอียดชุดที่ถูกใจ</p></div>
          <div><b>02</b><h3>แจ้งวันใช้งาน</h3><p>กรอกข้อมูลติดต่อและวันที่ต้องการเช่า</p></div>
          <div><b>03</b><h3>รอยืนยันจากร้าน</h3><p>ร้านตรวจสอบคิวและแจ้งยอดชำระ</p></div>
        </div>
      </section>

      <section className="collection" id="collection">
        <div className="section-heading">
          <div><span className="eyebrow">THE COLLECTION</span><h2>ชุดสวยรอให้คุณเลือก</h2><p>ค้นพบลุคที่ใช่สำหรับวันพิเศษ</p></div>
          <span className="count">{products.length} STYLES</span>
        </div>
        {loading ? <p className="empty">กำลังโหลดชุดสวย ๆ ...</p> : products.length ? <div className="product-grid">
          {products.map(p => {
            const images = [...(photos[p.id] || []), ...(p.image_url ? [p.image_url] : [])].filter(Boolean);
            return <article className="product-card" key={p.id}>
              <div className="product-photo">
                {images.length ? <img src={images[0]} alt={p.name} loading="lazy" onClick={() => setSelectedImage(images[0])} style={{ cursor: 'zoom-in' }} /> : <div className="photo-placeholder">♡<small>รูปชุดของคุณ</small></div>}
                <span className="photo-count">{images.length} รูป</span>
              </div>
              <div className="product-info">
                <h3>{p.name}</h3><p>{p.description}</p>
                <div className="product-meta">{p.size && <span>ไซซ์ {p.size}</span>}{p.color && <span>{p.color}</span>}</div>
                <div className="price-row">
                  <strong>{money(p.price_per_day)}<small> / วัน</small></strong>
                  <button className="primary mini" onClick={() => { setBooking(p); setCustomer(emptyCustomer); }}>จองชุดนี้</button>
                </div>
                {images.length > 1 && <div className="thumbs">{images.slice(1).map((u, i) => <img src={u} key={i} alt={`${p.name} รูปที่ ${i + 2}`} onClick={() => setSelectedImage(u)} style={{ cursor: 'zoom-in' }} />)}</div>}
              </div>
            </article>;
          })}
        </div> : <div className="empty"><span>♡</span><h3>กำลังเตรียมคอลเลกชันชุดสวย</h3><p>เจ้าของร้านจะเพิ่มรูปและรายละเอียดชุดเร็ว ๆ นี้</p></div>}
      </section>

      <section className="contact" id="contact">
        <span className="eyebrow">LET'S TALK</span>
        <h2>มีชุดในฝันอยู่ไหม?</h2>
        <p>ติดต่อร้านเพื่อสอบถามรายละเอียดและวันว่างของชุดได้เลย</p>
        <p>Instagram: herglamforrent.kkc</p>
      </section>

      {session && admin && adminView === 'products' && <section className="admin" id="admin">
        <div className="section-heading">
          <div><span className="eyebrow">STORE MANAGEMENT</span><h2>จัดการชุดของร้าน</h2><p>เพิ่ม แก้ไข ลบสินค้า และอัปโหลดรูปหลายรูป</p></div>
          <button className="outline small" onClick={signOut}><LogOut size={15} /> ออกจากระบบ</button>
        </div>
        <form className="admin-form" onSubmit={saveProduct}>
          <h3>{editingId ? 'แก้ไขสินค้า' : 'เพิ่มสินค้าใหม่'}</h3>
          <div className="form-grid">
            <label>ชื่อชุด<input required value={newProduct.name} onChange={e => setNewProduct({ ...newProduct, name: e.target.value })} /></label>
            <label>ราคาเช่าต่อวัน (บาท)<input required type="number" min="0" value={newProduct.price_per_day} onChange={e => setNewProduct({ ...newProduct, price_per_day: e.target.value })} /></label>
            <label>เงินมัดจำ (บาท)<input type="number" min="0" value={newProduct.deposit} onChange={e => setNewProduct({ ...newProduct, deposit: e.target.value })} /></label>
            <label>ไซซ์<input value={newProduct.size} onChange={e => setNewProduct({ ...newProduct, size: e.target.value })} /></label>
            <label>สี<input value={newProduct.color} onChange={e => setNewProduct({ ...newProduct, color: e.target.value })} /></label>
            <label className="wide">รายละเอียด<textarea value={newProduct.description} onChange={e => setNewProduct({ ...newProduct, description: e.target.value })} /></label>
            <label className="wide upload-label"><Upload size={18} /> เลือกรูปชุดหลายรูป<input type="file" accept="image/*" multiple onChange={e => setFiles(Array.from(e.target.files || []))} /><small>{files.length ? `เลือกรูปใหม่ ${files.length} รูป` : 'กดเพื่อเลือกรูปจากมือถือ'}</small></label>
          </div>
          <button className="primary" type="submit" disabled={saving}>{saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : <><Plus size={16} /> เพิ่มชุด</>}</button>
          {editingId && <button type="button" className="outline" onClick={resetForm}>ยกเลิกการแก้ไข</button>}
        </form>
        <div className="admin-products">
          <h3>รายการสินค้า ({products.length})</h3>
          {products.map(p => <div className="admin-product-row" key={p.id}>
            <strong>{p.name}</strong><span>{money(p.price_per_day)} / วัน</span>
            <button className="outline small" type="button" onClick={() => startEdit(p)}><Pencil size={15} /> แก้ไข</button>
            <button className="outline small" type="button" onClick={() => deleteProduct(p)}><Trash2 size={15} /> ลบ</button>
          </div>)}
        </div>
      </section>}

      {session && admin && adminView === 'bookings' && <section className="admin booking-page" id="admin-bookings">
        <div className="section-heading">
          <div><span className="eyebrow">CUSTOMER BOOKINGS</span><h2>รายการจองของลูกค้า</h2><p>ตรวจสอบคิว ยอดชำระ สลิป และเอกสาร</p></div>
          <button className="outline small" onClick={signOut}><LogOut size={15} /> ออกจากระบบ</button>
        </div>
        <button className="outline" onClick={loadRentalBookings} disabled={loadingBookings}><RefreshCw size={16} /> {loadingBookings ? 'กำลังโหลด...' : 'รีเฟรชรายการจอง'}</button>
        <div className="booking-summary">
          <div className="booking-stat"><span>การจองทั้งหมด</span><strong>{rentalBookings.length}</strong></div>
          <div className="booking-stat"><span>รอตรวจสอบ</span><strong>{rentalBookings.filter(x => x.status === 'pending').length}</strong></div>
          <div className="booking-stat"><span>รอตรวจสลิป</span><strong>{rentalBookings.filter(x => x.payment_status === 'submitted').length}</strong></div>
        </div>
        {loadingBookings ? <p className="empty">กำลังโหลดรายการจอง...</p> : !rentalBookings.length ? <div className="empty"><span>♡</span><h3>ยังไม่มีรายการจอง</h3></div> : <div className="booking-list">
          {rentalBookings.map(item => <article className="booking-card" key={item.id}>
            <div className="booking-card-head"><h3>{item.product_name}</h3><span className={`booking-status ${item.status}`}>{statusText(item.status)}</span></div>
            <div className="booking-details">
              <p><b>ลูกค้า:</b> {item.customer_name}</p><p><b>เบอร์โทร:</b> {item.phone}</p>
              <p><b>วันเวลาเช่า:</b> {item.start_date} {item.start_time || ''}</p><p><b>วันเวลาคืน:</b> {item.end_date} {item.end_time || ''}</p>
              <p><b>ราคา/วัน:</b> {money(item.price_per_day)} · <b>มัดจำ:</b> {money(item.deposit)}</p>
              <p><b>ค่าจัดส่ง:</b> {money(item.delivery_fee)} ({item.delivery_zone || item.delivery_method || '-'})</p>
              <p><b>สถานะชำระ:</b> {paymentText(item.payment_status)}</p><p><b>สถานะเอกสาร:</b> {verificationText(item.verification_status)}</p>
              <p><b>หมายเหตุ:</b> {item.notes || '-'}</p>
              {item.status === 'pending' && <div className="booking-actions"><button type="button" onClick={() => updateBookingStatus(item.id, 'confirmed')}>อนุมัติคำขอ / แจ้งให้ชำระ</button><button type="button" className="outline" onClick={() => updateBookingStatus(item.id, 'declined')}>ปฏิเสธ</button></div>}
              {item.status === 'confirmed' && <div className="booking-actions"><button type="button" onClick={() => updateBookingStatus(item.id, 'completed')}>เช่าสำเร็จ</button><button type="button" className="outline" onClick={() => updateBookingStatus(item.id, 'cancelled')}>ยกเลิก</button></div>}
              <label>ยอดชำระรวมที่ร้านกำหนด (บาท)<input type="number" min="0" value={totalInputs[item.id] ?? ''} onChange={e => setTotalInputs(prev => ({ ...prev, [item.id]: e.target.value }))} /></label>
              <button className="outline small" onClick={() => saveBookingTotal(item)}>บันทึกยอดชำระ</button>
              {item.payment_slip_path && <button className="outline" onClick={() => openPrivateFile(item.payment_slip_path)}><FileCheck size={16} /> เปิดดูสลิป</button>}
              {item.payment_status === 'submitted' && <div className="booking-actions"><button onClick={() => verifyPayment(item, 'verified')}>ตรวจสอบยอดแล้ว</button><button className="outline" onClick={() => verifyPayment(item, 'rejected')}>สลิปไม่ถูกต้อง</button></div>}
              {item.id_card_path && <button className="outline" onClick={() => openPrivateFile(item.id_card_path)}>เปิดดูเอกสารบัตรประชาชน</button>}
           {item.ig_profile_path && (
  <button className="outline" onClick={() => openPrivateFile(item.ig_profile_path)}>
    เปิดดูโปรไฟล์ Instagram
  </button>
)}

{item.fb_profile_path && (
  <button className="outline" onClick={() => openPrivateFile(item.fb_profile_path)}>
    เปิดดูโปรไฟล์ Facebook
  </button>
)}
              {item.verification_status === 'submitted' && <div className="booking-actions"><button onClick={() => verifyDocuments(item, 'verified')}>เอกสารผ่าน</button><button className="outline" onClick={() => verifyDocuments(item, 'rejected')}>เอกสารไม่ผ่าน</button></div>}
              <label>บันทึกถึงลูกค้า / หมายเหตุแอดมิน<textarea value={adminNotes[item.id] ?? item.admin_notes ?? ''} onChange={e => setAdminNotes(prev => ({ ...prev, [item.id]: e.target.value }))} /></label>
            </div>
          </article>)}
        </div>}
      </section>}

      {session && !admin && <section className="admin" id="customer-profile">
        <div className="section-heading">
          <div><span className="eyebrow">MEMBER ACCOUNT</span><h2>โปรไฟล์สมาชิก</h2><p>ข้อมูลส่วนตัว ประวัติการจอง และสิทธิประโยชน์</p></div>
          <button className="outline small" onClick={signOut}><LogOut size={15} /> ออกจากระบบ</button>
        </div>
        {loadingCustomerProfile ? <p>กำลังโหลดข้อมูลสมาชิก...</p> : <>
          <div className="admin-products">
            <h3>ข้อมูลส่วนตัว</h3>
            <p>ชื่อ: {customerProfile?.full_name || session.user?.user_metadata?.full_name || 'ยังไม่มีข้อมูล'}</p>
            <p>วันเกิด: {customerProfile?.birth_date || session.user?.user_metadata?.birth_date || 'ยังไม่มีข้อมูล'}</p>
            <h3>คะแนนสะสม</h3>
            <p>แต้มปัจจุบัน: {customerRewards?.points ?? 0} แต้ม</p>
            <p>จำนวนครั้งที่เช่าสำเร็จ: {customerRewards?.completed_rentals ?? 0} ครั้ง</p>
          </div>
          <div className="admin-products">
            <h3><Bell size={17} /> การแจ้งเตือน</h3>
            {notifications.length ? notifications.map(n => <div className="admin-product-row" key={n.id}>
              <span>{n.message || n.title || 'มีการอัปเดตการจอง'}</span>
              {!n.is_read && <button className="outline small" onClick={() => markNotificationRead(n)}>อ่านแล้ว</button>}
            </div>) : <p>ยังไม่มีการแจ้งเตือน</p>}
          </div>
          <div className="admin-products">
            <h3>ประวัติการจอง ({customerBookings.length})</h3>
            {customerBookings.length ? customerBookings.map(item => <article className="booking-card" key={item.id}>
              <div className="booking-card-head"><h3>{item.product_name}</h3><span className={`booking-status ${item.status}`}>{statusText(item.status)}</span></div>
              <p>วันเช่า: {item.start_date} {item.start_time || ''} ถึง {item.end_date} {item.end_time || ''}</p>
              <p>ยอดที่ร้านแจ้ง: {item.total_amount == null ? 'รอร้านสรุปยอด' : money(item.total_amount)}</p>
              <p>สถานะชำระเงิน: {paymentText(item.payment_status)}</p>
              <p>สถานะเอกสาร: {verificationText(item.verification_status)}</p>
              {item.status === 'confirmed' && item.payment_status !== 'verified' && <div className="upload-label">
                <label>แนบสลิปโอนเงิน<input type="file" accept="image/*,.pdf" onChange={e => setSlipFiles(prev => ({ ...prev, [item.id]: e.target.files?.[0] || null }))} /></label>
                <button className="primary" disabled={uploadingFor === item.id} onClick={() => submitSlip(item)}><CreditCard size={16} /> {uploadingFor === item.id ? 'กำลังส่ง...' : 'ส่งสลิปให้ร้านตรวจสอบ'}</button>
              </div>}
              {item.verification_status !== 'verified' && <div className="upload-label">
                <p><b>เอกสารยืนยันตัวตนสำหรับลูกค้าใหม่</b></p>
                <small>แนบรูปบัตรประชาชนโดยปิดเลขบัตรได้ และภาพโปรไฟล์ IG/FB ที่แสดงตัวตนจริง เก็บในพื้นที่ส่วนตัวของร้าน</small>
                <label>รูปบัตรประชาชน<input type="file" accept="image/*,.pdf" onChange={e => setIdFiles(prev => ({ ...prev, [item.id]: e.target.files?.[0] || null }))} /></label>
           <label>
  ภาพโปรไฟล์ Instagram
  <input
    type="file"
    accept="image/*,.pdf"
    onChange={e => setIgFiles(prev => ({
      ...prev,
      [item.id]: e.target.files?.[0] || null
    }))}
  />
  <small>{igFiles[item.id]?.name || 'ยังไม่ได้เลือกไฟล์ Instagram'}</small>
</label>

<label>
  ภาพโปรไฟล์ Facebook
  <input
    type="file"
    accept="image/*,.pdf"
    onChange={e => setFbFiles(prev => ({
      ...prev,
      [item.id]: e.target.files?.[0] || null
    }))}
  />
  <small>{fbFiles[item.id]?.name || 'ยังไม่ได้เลือกไฟล์ Facebook'}</small>
</label>
                <button className="outline" disabled={uploadingFor === item.id} onClick={() => submitIdentity(item)}><Upload size={16} /> {uploadingFor === item.id ? 'กำลังส่ง...' : 'ส่งเอกสารยืนยันตัวตน'}</button>
              </div>}
            </article>) : <p>ยังไม่มีประวัติการจองที่ผูกกับบัญชีนี้ หากจองโดยไม่เข้าสู่ระบบ รายการจะไม่ปรากฏในหน้านี้</p>}
          </div>
        </>}
      </section>}

      <footer>
        <a className="brand" href="#"><span className="brand-mark">♡</span>Herglamforrent.kkc</a>
        <p>Made with love ♡</p>
        <button className="text-btn" onClick={() => setShowLogin(true)}>เข้าสู่ระบบเจ้าของร้าน</button>
      </footer>

      {showLogin && <div className="modal-backdrop" onClick={() => setShowLogin(false)}>
        <form className="modal" onSubmit={signIn} onClick={e => e.stopPropagation()}>
          <button type="button" className="modal-close" onClick={() => setShowLogin(false)}><X /></button>
          <span className="eyebrow">OWNER LOGIN</span><h2>เข้าสู่ระบบเจ้าของร้าน</h2>
          <label>อีเมล<input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label>รหัสผ่าน<input type="password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
          <button type="button" className="text-btn" onClick={sendResetEmail}>ลืมรหัสผ่าน? ส่งลิงก์ตั้งรหัสผ่านใหม่</button>
          <button className="primary" type="submit">เข้าสู่ระบบ</button>
        </form>
      </div>}

      {showCustomerLogin && <div className="modal-backdrop" onClick={() => setShowCustomerLogin(false)}>
        <form className="modal" onSubmit={customerMode === 'register' ? customerSignUp : customerSignIn} onClick={e => e.stopPropagation()}>
          <button type="button" className="modal-close" onClick={() => setShowCustomerLogin(false)}><X /></button>
          <span className="eyebrow">MEMBER ACCOUNT</span><h2>{customerMode === 'register' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบสมาชิก'}</h2>
          {customerMode === 'register' && <>
            <label>ชื่อ-นามสกุล<input required value={customerName} onChange={e => setCustomerName(e.target.value)} /></label>
            <label>วันเกิด<input required type="date" value={customerBirthDate} onChange={e => setCustomerBirthDate(e.target.value)} /></label>
          </>}
          <label>อีเมล<input required type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} /></label>
          <label>รหัสผ่าน<input required type="password" minLength={6} value={customerPassword} onChange={e => setCustomerPassword(e.target.value)} /></label>
          <button className="primary" type="submit">{customerMode === 'register' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}</button>
          <button type="button" className="text-btn" onClick={() => setCustomerMode(customerMode === 'register' ? 'login' : 'register')}>{customerMode === 'register' ? 'มีบัญชีแล้ว? เข้าสู่ระบบ' : 'ยังไม่มีบัญชี? สมัครสมาชิก'}</button>
        </form>
      </div>}

      {booking && <div className="modal-backdrop" onClick={() => setBooking(null)}>
        <form className="modal" onSubmit={submitBooking} onClick={e => e.stopPropagation()}>
          <button type="button" className="modal-close" onClick={() => setBooking(null)}><X /></button>
          <span className="eyebrow">BOOK YOUR DRESS</span><h2>จอง {booking.name}</h2>
          <p className="modal-price">{money(booking.price_per_day)} / วัน · มัดจำ {money(booking.deposit)}</p>
          {!session && <p>เข้าสู่ระบบสมาชิกก่อนจอง หากต้องการดูประวัติการจองในบัญชี</p>}
          <label>ชื่อผู้จอง<input required value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} /></label>
          <label>เบอร์โทร<input required type="tel" value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} /></label>
          <div className="form-grid">
            <label>
  วันเริ่มเช่า
  <input
    required
    type="date"
    min={new Date().toLocaleDateString('en-CA')}
    value={customer.start}
    onChange={e => {
      const start = e.target.value;
      setCustomer(prev => ({
        ...prev,
        start,
        end: nextDay(start)
      }));
    }}
  />
</label>
            <label>
  วันคืนชุด (อัตโนมัติ 24 ชั่วโมง)
  <input
    type="date"
    value={customer.end}
    disabled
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
    onChange={e => {
      const time = e.target.value;
      setCustomer(prev => ({
        ...prev,
        startTime: time,
        endTime: time
      }));
    }}
  />
</label>
         <label>
  เวลาคืนชุด (ตรงกับเวลาเริ่มเช่า)
  <input
    type="time"
    value={customer.endTime}
    disabled
  />
</label>
          </div>
          <label>วิธีรับชุด<select required value={customer.deliveryMethod} onChange={e => setCustomer({ ...customer, deliveryMethod: e.target.value, deliveryZone: '' })}>
            <option value="">-- เลือกวิธีรับชุด --</option>
            <option value="pickup">รับเองที่ร้าน (ฟรี)</option>
            <option value="grab">เรียก Grab เอง (ลูกค้าจ่าย Grab)</option>
            <option value="shop_delivery">ร้านไปส่ง</option>
            <option value="shop_roundtrip">ร้านไปส่งและรับคืน</option>
          </select></label>
          {['shop_delivery', 'shop_roundtrip'].includes(customer.deliveryMethod) && <label>พื้นที่จัดส่ง<select required value={customer.deliveryZone} onChange={e => setCustomer({ ...customer, deliveryZone: e.target.value })}>
            <option value="">-- เลือกพื้นที่ --</option><option value="หลังมอ">หลังมอ</option><option value="กังสดาล">กังสดาล</option>
          </select></label>}
          {customer.deliveryMethod && <p>ค่าจัดส่ง: {customer.deliveryMethod === 'pickup' ? 'ฟรี' : customer.deliveryMethod === 'grab' ? 'ลูกค้าจ่าย Grab เอง' : customer.deliveryMethod === 'shop_delivery' ? (customer.deliveryZone === 'หลังมอ' ? '15 บาท' : customer.deliveryZone === 'กังสดาล' ? '20 บาท' : 'กรุณาเลือกพื้นที่') : (customer.deliveryZone === 'หลังมอ' ? '25 บาท' : customer.deliveryZone === 'กังสดาล' ? '35 บาท' : 'กรุณาเลือกพื้นที่')}</p>}
          <label>หมายเหตุ<textarea value={customer.notes} onChange={e => setCustomer({ ...customer, notes: e.target.value })} /></label>
          <button className="primary" type="submit" disabled={saving}><CalendarDays size={16} /> {saving ? 'กำลังส่งคำขอ...' : 'ส่งคำขอจอง'}</button>
          <small>การส่งคำขอยังไม่ถือว่าได้รับการยืนยันหรือจองคิว กรุณารอร้านตรวจสอบและแจ้งยอดก่อนชำระเงิน</small>
        </form>
      </div>}

      {selectedImage && <div className="modal-backdrop" onClick={() => setSelectedImage(null)} style={{ zIndex: 9999 }}>
        <div style={{ position: 'relative', maxWidth: '95%', maxHeight: '90vh' }} onClick={e => e.stopPropagation()}>
          <button className="modal-close" onClick={() => setSelectedImage(null)}><X /></button>
          <img src={selectedImage} alt="รูปชุดขนาดใหญ่" style={{ maxWidth: '100%', maxHeight: '85vh', objectFit: 'contain', borderRadius: '12px' }} />
        </div>
      </div>}

      {notice && <div className="toast" onClick={() => setNotice('')}>{notice} <X size={15} /></div>}
    </div>
  );
}
