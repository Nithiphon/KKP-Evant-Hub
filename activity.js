let activities = [];
let deleteActivityId = null;
let searchTimeout;

// ========== VALIDATION FUNCTIONS ==========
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

function validateImageFile(file) {
    const maxSize = 5 * 1024 * 1024; // 5MB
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

// ========== IMAGE COMPRESSION ==========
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

// ========== FIRESTORE INITIALIZATION ==========
function initializeFirestore() {
    if (window.db) {
        console.log('Firebase initialized successfully');
        
        window.db.collection("activities").onSnapshot(snapshot => {
            activities = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            // เรียงลำดับจากใหม่ไปเก่า
            activities.sort((a, b) => {
                const dateA = new Date(a.activityDate);
                const dateB = new Date(b.activityDate);
                return dateB - dateA;
            });
            console.log('Data loaded:', activities.length, 'activities');
            renderActivities();
            updateStats();
        }, error => {
            console.error("เกิดข้อผิดพลาดในการโหลดข้อมูล:", error);
            showToast('เกิดข้อผิดพลาดในการโหลดข้อมูล', 'error');
        });
        
    } else {
        console.error('Firebase not initialized');
        showToast('ไม่สามารถเชื่อมต่อฐานข้อมูลได้', 'error');
    }
}

// ========== UPDATE STATISTICS ==========
function updateStats() {
    const totalCount = document.getElementById('totalCount');
    if (totalCount) {
        totalCount.textContent = activities.length;
    }
}

// ========== RENDER ACTIVITIES ==========
function renderActivities(data = activities) {
    const list = document.getElementById('activitiesList');
    
    if (!data || data.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📭</div>
                <h3>ยังไม่มีกิจกรรม</h3>
                <p>เริ่มต้นเพิ่มกิจกรรมแรกของคุณได้เลย</p>
            </div>
        `;
        return;
    }
    
    list.innerHTML = data.map(activity => {
        const imageHtml = activity.coverImage 
            ? `<img src="${escapeHtml(activity.coverImage)}" alt="Activity Cover">`
            : '📸';
        
        const driveLinksArray = activity.driveLinks.split('\n').filter(link => link.trim());
        const driveLinksHtml = driveLinksArray.map((link, index) => 
            `<a href="${escapeHtml(link.trim())}" target="_blank" rel="noopener noreferrer" class="link-badge">
                🔗 ลิงค์ ${index + 1}
            </a>`
        ).join('');
        
        const tagsArray = activity.activityTags.split(',').map(tag => tag.trim());
        const tagsHtml = tagsArray.map(tag => 
            `<span class="tag">${escapeHtml(tag)}</span>`
        ).join('');
        
        // แปลงวันที่เป็นรูปแบบไทย
        const formattedDate = formatThaiDate(activity.activityDate);
        
        return `
            <div class="activity-item">
                <div class="activity-image">
                    ${imageHtml}
                </div>
                <div class="activity-info">
                    <div class="activity-header">
                        <div>
                            <h3 class="activity-title">${escapeHtml(activity.activityName)}</h3>
                            <p class="activity-date">📅 ${formattedDate}</p>
                        </div>
                    </div>
                    <div class="tags">${tagsHtml}</div>
                    <p class="activity-description">${escapeHtml(activity.activityDescription)}</p>
                    <div class="activity-links">
                        ${driveLinksHtml}
                    </div>
                </div>
                <div class="activity-actions">
                    <button class="btn btn-danger btn-small" onclick="openDeleteModal('${activity.id}', '${escapeHtml(activity.activityName)}')">
                        🗑️ ลบ
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// ========== FORMAT DATE ==========
function formatThaiDate(dateString) {
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('th-TH', options);
}

// ========== ESCAPE HTML ==========
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ========== DELETE MODAL ==========
function openDeleteModal(activityId, activityName) {
    deleteActivityId = activityId;
    document.getElementById('deleteActivityName').textContent = activityName;
    document.getElementById('deleteModal').classList.add('active');
}

function closeDeleteModal() {
    deleteActivityId = null;
    document.getElementById('deleteModal').classList.remove('active');
}

function confirmDelete() {
    if (!deleteActivityId || !window.db) return;
    
    const modal = document.getElementById('deleteModal');
    const deleteBtn = modal.querySelector('.btn-danger');
    const originalText = deleteBtn.textContent;
    
    deleteBtn.textContent = 'กำลังลบ...';
    deleteBtn.disabled = true;
    
    window.db.collection("activities").doc(deleteActivityId).delete()
        .then(() => {
            showToast('✅ ลบกิจกรรมสำเร็จแล้ว');
            closeDeleteModal();
        })
        .catch(error => {
            console.error("Error deleting document:", error);
            showToast('เกิดข้อผิดพลาดในการลบข้อมูล', 'error');
            deleteBtn.textContent = originalText;
            deleteBtn.disabled = false;
        });
}

// ========== TOAST NOTIFICATION ==========
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'show';
    
    if (type === 'error') {
        toast.classList.add('error');
    }
    
    setTimeout(() => {
        toast.className = toast.className.replace('show', '');
    }, 3000);
}

// ========== SEARCH FUNCTIONALITY ==========
const searchInput = document.getElementById('searchInput');
if (searchInput) {
    searchInput.addEventListener('input', function(e) {
        const searchQuery = e.target.value.toLowerCase();
        
        clearTimeout(searchTimeout);
        
        searchTimeout = setTimeout(() => {
            const filteredActivities = activities.filter(activity => 
                activity.activityTags.toLowerCase().includes(searchQuery) ||
                activity.activityName.toLowerCase().includes(searchQuery) ||
                activity.activityDescription.toLowerCase().includes(searchQuery)
            );
            
            renderActivities(filteredActivities);
        }, 300);
    });
}

// ========== FORM SUBMISSION ==========
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(initializeFirestore, 1000);
    
    const activityForm = document.getElementById('activityForm');
    if (activityForm) {
        activityForm.addEventListener('submit', function(e) {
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
                createdAt: new Date().toISOString()
            };

            const validationErrors = validateActivityData(activityData);
            if (validationErrors.length > 0) {
                showToast(validationErrors.join(', '), 'error');
                return;
            }

            const submitBtn = this.querySelector('.btn-primary');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<span class="btn-icon">⏳</span> กำลังบันทึก...';
            submitBtn.disabled = true;

            const saveActivity = (coverImage) => {
                activityData.coverImage = coverImage;
                
                if (window.db) {
                    window.db.collection("activities").add(activityData)
                        .then((docRef) => {
                            console.log('Document written with ID:', docRef.id);
                            showToast('✅ เพิ่มกิจกรรมสำเร็จแล้ว!');
                            activityForm.reset();
                        })
                        .catch(err => {
                            console.error("เกิดข้อผิดพลาดในการบันทึกข้อมูล:", err);
                            let errorMessage = 'เกิดข้อผิดพลาดในการบันทึกข้อมูล';
                            
                            if (err.code === 'permission-denied') {
                                errorMessage = 'ไม่มีสิทธิ์ในการบันทึกข้อมูล';
                            } else if (err.message.includes('longer than 1048487 bytes')) {
                                errorMessage = 'รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกรูปภาพที่มีขนาดเล็กกว่า';
                            }
                            
                            showToast(errorMessage, 'error');
                        })
                        .finally(() => {
                            submitBtn.innerHTML = originalText;
                            submitBtn.disabled = false;
                        });
                } else {
                    showToast('ไม่สามารถเชื่อมต่อฐานข้อมูลได้', 'error');
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                }
            };

            if (file && file.size > 0) {
                compressImage(file, 800, 0.7)
                    .then(compressedDataUrl => {
                        saveActivity(compressedDataUrl);
                    })
                    .catch(error => {
                        console.error('Error compressing image:', error);
                        showToast('เกิดข้อผิดพลาดในการบีบอัดรูปภาพ', 'error');
                        submitBtn.innerHTML = originalText;
                        submitBtn.disabled = false;
                    });
            } else {
                saveActivity(null);
            }
        });
    }
});

// ========== CLOSE MODAL ON OUTSIDE CLICK ==========
document.getElementById('deleteModal').addEventListener('click', function(e) {
    if (e.target === this) {
        closeDeleteModal();
    }
});