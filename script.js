let activities = [];
let searchTimeout;

// ฟังก์ชันกรองกิจกรรมตามหมวดหมู่
function filterByCategory(tag) {
    if (!tag) {
        renderActivities(activities);
        return;
    }
    const filtered = activities.filter(activity =>
        (activity.activityTags && activity.activityTags.toLowerCase().includes(tag.toLowerCase())) ||
        (activity.activityName && activity.activityName.toLowerCase().includes(tag.toLowerCase()))
    );
    renderActivities(filtered);
}

// เมื่อ DOM โหลดเสร็จ ให้ผูกปุ่มหมวดหมู่
document.addEventListener('DOMContentLoaded', function() {
    const categoryButtons = document.querySelectorAll('.category-btn');
    categoryButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            categoryButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            const tag = this.getAttribute('data-tag');
            filterByCategory(tag);
        });
    });
});

// ฟังก์ชันตรวจสอบความถูกต้องของข้อมูลกิจกรรม
function validateActivityData(data) {
  const errors = [];
  if (!data.activityName || data.activityName.trim().length < 2) {
    errors.push('ชื่อกิจกรรมต้องมีอย่างน้อย 2 ตัวอักษร');
  }
  if (!data.activityDate) {
    errors.push('กรุณาเลือกวันที่จัดกิจกรรม');
  }
  if (!data.activityTags || data.activityTags.trim().length < 1) {
    errors.push('กรุณากรอกแท็ก');
  }
  if (!data.activityDescription || data.activityDescription.trim().length < 5) {
    errors.push('รายละเอียดกิจกรรมต้องมีอย่างน้อย 5 ตัวอักษร');
  }
  if (!data.driveLinks || data.driveLinks.trim().length < 10) {
    errors.push('กรุณากรอกลิงค์ Google Drive ที่ถูกต้อง');
  }
  return errors;
}

// ฟังก์ชันตรวจสอบ URL
function isValidUrl(string) {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
}

// ฟังก์ชันตรวจสอบขนาดไฟล์รูปภาพ
function validateImageFile(file) {
  const maxSize = 5 * 1024 * 1024;
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (file && file.size > 0) {
    if (file.size > maxSize) {
      return 'ขนาดไฟล์ต้องไม่เกิน 5MB';
    }
    if (!allowedTypes.includes(file.type)) {
      return 'รองรับเฉพาะไฟล์รูปภาพ (JPEG, PNG, GIF, WebP)';
    }
  }
  return null;
}

// ฟังก์ชันบีบอัดรูปภาพ
function compressImage(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = function() {
      let { width, height } = img;
      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }
      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(img, 0, 0, width, height);
      const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
      const compressedSize = Math.ceil((compressedDataUrl.length * 3) / 4);
      console.log(`Original size: ${file.size} bytes, Compressed size: ${compressedSize} bytes`);
      if (compressedSize > 800000) {
        compressImage(file, maxWidth * 0.8, quality * 0.8).then(resolve).catch(reject);
      } else {
        resolve(compressedDataUrl);
      }
    };
    img.onerror = reject;
    const reader = new FileReader();
    reader.onload = function(e) {
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// โหลดข้อมูลแบบ Real-time โดยใช้ onSnapshot
function initializeFirestore() {
  if (window.db) {
    console.log('Firebase initialized successfully');
    window.db.collection("activities").get().then(() => {
      console.log('Firestore connection successful');
      window.db.collection("activities").onSnapshot(snapshot => {
          activities = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          console.log('Data loaded:', activities.length, 'activities');
          renderActivities();
      }, error => {
          console.error("เกิดข้อผิดพลาดในการโหลดข้อมูล:", error);
          if (error.code === 'permission-denied') {
            showToast('กรุณาตั้งค่า Firebase Firestore Rules ให้อนุญาตการอ่านและเขียนข้อมูล', 'error');
          } else {
            showToast('เกิดข้อผิดพลาดในการโหลดข้อมูล: ' + error.message, 'error');
          }
      });
    }).catch(error => {
      console.error('Firestore connection failed:', error);
      if (error.code === 'permission-denied') {
        showToast('กรุณาตั้งค่า Firebase Firestore Rules ให้อนุญาตการอ่านและเขียนข้อมูล', 'error');
      } else {
        showToast('ไม่สามารถเชื่อมต่อฐานข้อมูลได้: ' + error.message, 'error');
      }
    });
  } else {
    console.error('Firebase not initialized');
    showToast('ไม่สามารถเชื่อมต่อฐานข้อมูลได้', 'error');
  }
}

// รอให้ DOM โหลดเสร็จก่อนเริ่มต้น Firebase
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(initializeFirestore, 1000);
  if (document.getElementById('activityForm')) {
    initializeAddActivityPage();
  }
});

// Smooth scroll for same-page anchor links
document.addEventListener('click', function(e) {
  const anchor = e.target.closest && e.target.closest('a[href^="#"]');
  if (!anchor) return;

  const hash = anchor.getAttribute('href');
  if (!hash || hash === '#') return;

  let targetEl;
  try {
    targetEl = document.querySelector(hash);
  } catch (err) {
    return;
  }
  if (!targetEl) return;

  e.preventDefault();

  const prefersReduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offset = 80;

  if (prefersReduce) {
    targetEl.scrollIntoView(true);
    history.pushState(null, '', hash);
    return;
  }

  const targetY = targetEl.getBoundingClientRect().top + window.pageYOffset - offset;
  window.scrollTo({ top: targetY, behavior: 'smooth' });

  setTimeout(() => {
    try { history.pushState(null, '', hash); } catch (e) { }
  }, 500);
});

// ฟังก์ชันสำหรับหน้า add-activity
function initializeAddActivityPage() {
  document.getElementById('activityForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const formData = new FormData(this);
    const file = formData.get("coverImage");
    const imageError = validateImageFile(file);
    if (imageError) {
      showToast(imageError, 'error');
      return;
    }
    const activityData = {
      activityName: formData.get('activityName').trim(),
      activityDate: formData.get('activityDate'),
      activityTags: formData.get('activityTags').trim(),
      coverImage: null,
      activityDescription: formData.get('activityDescription').trim(),
      driveLinks: formData.get('driveLinks').trim(),
      createdAt: new Date().toLocaleDateString('th-TH')
    };
    const validationErrors = validateActivityData(activityData);
    if (validationErrors.length > 0) {
      showToast(validationErrors.join('\n'), 'error');
      return;
    }
    const submitBtn = this.querySelector('.submit-btn');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'กำลังบันทึก...';
    submitBtn.disabled = true;
    const saveActivity = (coverImage) => {
      activityData.coverImage = coverImage;
      if (window.db) {
        console.log('Attempting to save data:', activityData);
        window.db.collection("activities").add(activityData).then((docRef) => {
          console.log('Document written with ID:', docRef.id);
          showToast('✅ เพิ่มกิจกรรมสำเร็จแล้ว!');
          this.reset();
          if (typeof renderActivities === 'function') {
            setTimeout(() => {
              window.db.collection("activities").get().then(snapshot => {
                activities = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                renderActivities();
              });
            }, 1000);
          }
        }).catch(err => {
          console.error("เกิดข้อผิดพลาดในการบันทึกข้อมูล:", err);
          let errorMessage = 'เกิดข้อผิดพลาดในการบันทึกข้อมูล';
          if (err.code === 'permission-denied') {
            errorMessage = 'ไม่มีสิทธิ์ในการบันทึกข้อมูล กรุณาตรวจสอบการตั้งค่าความปลอดภัย';
          } else if (err.code === 'unavailable') {
            errorMessage = 'ฐานข้อมูลไม่พร้อมใช้งาน กรุณาลองใหม่อีกครั้ง';
          } else if (err.message.includes('longer than 1048487 bytes')) {
            errorMessage = 'รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกรูปภาพที่มีขนาดเล็กกว่า';
          } else if (err.message) {
            errorMessage += ': ' + err.message;
          }
          showToast(errorMessage, 'error');
        }).finally(() => {
          submitBtn.textContent = originalText;
          submitBtn.disabled = false;
        });
      } else {
        console.error('Firebase database not available');
        showToast('ไม่สามารถเชื่อมต่อฐานข้อมูลได้', 'error');
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
      }
    };
    if (file && file.size > 0) {
      compressImage(file, 800, 0.7).then(compressedDataUrl => {
        saveActivity(compressedDataUrl);
      }).catch(error => {
        console.error('Error compressing image:', error);
        showToast('เกิดข้อผิดพลาดในการบีบอัดรูปภาพ', 'error');
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
      });
    } else {
      saveActivity(null);
    }
  });
}

// เพิ่ม Event Listener สำหรับช่องค้นหา
const searchInput = document.getElementById('searchInput');
if (searchInput) {
  searchInput.addEventListener('input', function(e) {
    const searchContainer = document.querySelector('.search-container');
    const searchQuery = e.target.value.toLowerCase();
    clearTimeout(searchTimeout);
    if (searchContainer) {
      searchContainer.classList.add('searching');
    }
    searchTimeout = setTimeout(() => {
        const filteredActivities = activities.filter(activity => 
            activity.activityTags.toLowerCase().includes(searchQuery) ||
            activity.activityName.toLowerCase().includes(searchQuery)
        );
        renderActivities(filteredActivities);
        if (searchContainer) {
          setTimeout(() => {
              searchContainer.classList.remove('searching');
              const activitiesGrid = document.getElementById('activitiesGrid');
              activitiesGrid.classList.add('search-results-refresh');
              setTimeout(() => {
                  activitiesGrid.classList.remove('search-results-refresh');
              }, 500);
          }, 500);
        }
    }, 500);
  });
}

// ฟังก์ชันป้องกัน XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ฟังก์ชัน render ข้อมูลกิจกรรม
function renderActivities(data = activities) {
  const grid = document.getElementById('activitiesGrid');
  if (!data || data.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>ยังไม่มีข้อมูลกิจกรรม</h3>
        <p>เป็นคนแรกที่แบ่งปันกิจกรรมของคุณกับทุกคน!</p>
      </div>
    `;
    return;
  }
  grid.innerHTML = data.map(activity => {
    const imageHtml = activity.coverImage 
      ? `<img src="${escapeHtml(activity.coverImage)}" alt="Activity Cover" class="activity-image">`
      : '<div class="activity-image" style="background: #e2e8f0; display: flex; align-items: center; justify-content: center; color: #64748b;">📸</div>';
    const driveLinksArray = activity.driveLinks.split('\n').filter(link => link.trim());
    const driveLink = driveLinksArray[0] ? driveLinksArray[0].trim() : '#';
    const tagsArray = activity.activityTags.split(',').map(tag => tag.trim());
    const tagsHtml = tagsArray.map(tag => 
      `<span class="tag-badge">${escapeHtml(tag)}</span>`
    ).join(' ');
    return `
      <div class="activity-item">
        ${imageHtml}
        <div class="activity-details">
          <h1 class="activity-title">${escapeHtml(activity.activityName)}</h1>
          <div class="activity-date">วันที่: ${escapeHtml(activity.activityDate)}</div>
          <div class="activity-category">หมวดหมู่: ${escapeHtml(activity.activityTags.split(',')[0] || 'ไม่ระบุ')}</div>
          <div class="tags-container">${tagsHtml}</div>
          <p class="activity-description">${escapeHtml(activity.activityDescription)}</p>
          <a href="${escapeHtml(driveLink)}" target="_blank" rel="noopener noreferrer" class="view-btn">ดูรูปภาพ -></a>
        </div>
      </div>
    `;
  }).join('');
}

// Toast Notification
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  if (type === 'error' && message.includes('\n')) {
    toast.innerHTML = message.split('\n').map(line => `<div>${line}</div>`).join('');
  } else {
    toast.textContent = message;
  }
  toast.className = 'show';
  if (type === 'error') {
    toast.style.background = 'linear-gradient(90deg, #e53e3e, #f87171)';
    setTimeout(() => {
      toast.className = toast.className.replace('show', '');
    }, 5000);
  } else {
    toast.style.background = 'linear-gradient(90deg, #44e5af, #44da5a)';
    setTimeout(() => {
      toast.className = toast.className.replace('show', '');
    }, 3000);
  }
}

// ระบบค้นหาแท็ก
const searchInputChange = document.getElementById('searchInput');
if (searchInputChange) {
  searchInputChange.addEventListener('change', function() {
  const searchTerm = this.value.toLowerCase();
  const filteredActivities = activities.filter(activity =>
    activity.activityTags.toLowerCase().includes(searchTerm) ||
    activity.activityName.toLowerCase().includes(searchTerm)
  );
  renderActivities(filteredActivities);
  if (searchTerm && filteredActivities.length > 0) {
    showToast('🔍 พบข้อมูลที่ค้นหาแล้ว!');
  } else if (searchTerm) {
    showToast('ไม่พบข้อมูลที่ค้นหา', 'error');
  }
  });
}

// Mobile Menu Toggle
const mobileMenuToggle = document.getElementById('mobileMenuToggle');
const sidebarNav = document.querySelector('.sidebar-nav');

if (mobileMenuToggle && sidebarNav) {
  mobileMenuToggle.addEventListener('click', function(e) {
    e.stopPropagation();
    this.classList.toggle('active');
    sidebarNav.classList.toggle('mobile-active');
    
    if (sidebarNav.classList.contains('mobile-active')) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  });
  
  // ปิดเมนูเมื่อคลิกลิงก์
  const navLinks = sidebarNav.querySelectorAll('a');
  navLinks.forEach(link => {
    link.addEventListener('click', function() {
      mobileMenuToggle.classList.remove('active');
      sidebarNav.classList.remove('mobile-active');
      document.body.style.overflow = '';
    });
  });
  
  // ปิดเมนูเมื่อคลิกข้างนอก
  document.addEventListener('click', function(e) {
    if (!e.target.closest('.sidebar') && sidebarNav.classList.contains('mobile-active')) {
      mobileMenuToggle.classList.remove('active');
      sidebarNav.classList.remove('mobile-active');
      document.body.style.overflow = '';
    }
  });
}

// เพิ่มโค้ดนี้ในไฟล์ script.js ที่มีอยู่แล้ว

// ฟังก์ชันสำหรับเมนูมือถือ
document.addEventListener('DOMContentLoaded', function() {
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');
  
  if (hamburger && mobileMenu) {
      // เปิด/ปิดเมนูมือถือ
      hamburger.addEventListener('click', function() {
          this.classList.toggle('active');
          mobileMenu.classList.toggle('active');
          document.body.style.overflow = mobileMenu.classList.contains('active') ? 'hidden' : '';
      });
      
      // ปิดเมนูเมื่อคลิกลิงค์
      const mobileLinks = mobileMenu.querySelectorAll('a, .mobile-category-btn');
      mobileLinks.forEach(link => {
          link.addEventListener('click', function() {
              hamburger.classList.remove('active');
              mobileMenu.classList.remove('active');
              document.body.style.overflow = '';
              
              // ถ้าเป็นปุ่มหมวดหมู่ ให้กรองกิจกรรม
              if (this.classList.contains('mobile-category-btn')) {
                  const tag = this.getAttribute('data-tag');
                  filterByCategory(tag);
                  
                  // อัพเดตสถานะ active ของปุ่ม
                  document.querySelectorAll('.mobile-category-btn').forEach(btn => {
                      btn.classList.remove('active');
                  });
                  this.classList.add('active');
              }
          });
      });
      
      // ปิดเมนูเมื่อคลิกนอกเมนู
      document.addEventListener('click', function(event) {
          if (!hamburger.contains(event.target) && !mobileMenu.contains(event.target)) {
              hamburger.classList.remove('active');
              mobileMenu.classList.remove('active');
              document.body.style.overflow = '';
          }
      });
  }
  
  // ปรับปรุงฟังก์ชัน filterByCategory ให้รองรับมือถือ
  const originalFilterByCategory = window.filterByCategory;
  window.filterByCategory = function(tag) {
      originalFilterByCategory(tag);
      
      // อัพเดตสถานะ active ของปุ่มหมวดหมู่ทั้งใน sidebar และ mobile menu
      document.querySelectorAll('.category-btn, .mobile-category-btn').forEach(btn => {
          btn.classList.remove('active');
          if (btn.getAttribute('data-tag') === tag) {
              btn.classList.add('active');
          }
      });
  };
});