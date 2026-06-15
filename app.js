document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const customerForm = document.getElementById('customerForm');
  const btnSubmit = document.getElementById('btnSubmit');
  const btnSubmitText = btnSubmit.querySelector('.btn-text');
  const btnSubmitSpinner = btnSubmit.querySelector('.btn-spinner');
  
  const connectionStatus = document.getElementById('connectionStatus');
  const quickPasteInput = document.getElementById('quickPasteInput');
  
  // Image Upload Elements
  const uploadContainer = document.getElementById('uploadContainer');
  const imageInput = document.getElementById('imageInput');
  const uploadPlaceholder = document.getElementById('uploadPlaceholder');
  const uploadPreviewGrid = document.getElementById('uploadPreviewGrid');
  
  // Settings Modal Elements
  const btnOpenSettings = document.getElementById('btnOpenSettings');
  const btnCloseSettings = document.getElementById('btnCloseSettings');
  const settingsModal = document.getElementById('settingsModal');
  const sheetUrlInput = document.getElementById('sheetUrl');
  const btnSaveSettings = document.getElementById('btnSaveSettings');
  const btnTestConnection = document.getElementById('btnTestConnection');
  const testResult = document.getElementById('testResult');
  
  // Toast container
  const toastContainer = document.getElementById('toastContainer');

  // State Variables
  let googleScriptUrl = localStorage.getItem('googleScriptUrl') || 'https://script.google.com/macros/s/AKfycbyRfbO-I6fy9r4k4_PnkkVls__qRQUaj48byC6afYivqDhw0JWpocZMwFC9kY9v2zYO5A/exec';
  let selectedImages = []; // Array of objects: { name: fileName, content: base64Data }
  
  // Initialize app state
  initApp();

  function initApp() {
    if (googleScriptUrl) {
      sheetUrlInput.value = googleScriptUrl;
      updateConnectionStatus(true);
    } else {
      updateConnectionStatus(false);
    }
  }

  function updateConnectionStatus(isConnected) {
    if (isConnected) {
      connectionStatus.className = 'status-banner status-success';
      connectionStatus.innerHTML = `
        <i class="fa-solid fa-circle-check"></i>
        <span>Đã kết nối với Google Sheets. Sẵn sàng đồng bộ dữ liệu!</span>
      `;
      btnSubmit.disabled = false;
    } else {
      connectionStatus.className = 'status-banner status-warning';
      connectionStatus.innerHTML = `
        <i class="fa-solid fa-circle-exclamation"></i>
        <span>Chưa cấu hình Google Sheets URL. Nhấn nút <i class="fa-solid fa-gear"></i> bên dưới để cấu hình.</span>
      `;
      btnSubmit.disabled = true;
    }
  }

  // ==========================================================================
  // TOAST NOTIFICATIONS (Thông báo nổi)
  // ==========================================================================
  function showToast(title, message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-circle-info';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-circle-exclamation';

    toast.innerHTML = `
      <div class="toast-icon"><i class="fa-solid ${iconClass}"></i></div>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
      </div>
      <button class="toast-close"><i class="fa-solid fa-xmark"></i></button>
    `;

    toastContainer.appendChild(toast);

    // Auto remove
    const autoRemoveId = setTimeout(() => {
      removeToast(toast);
    }, 4000);

    // Manual close
    toast.querySelector('.toast-close').addEventListener('click', () => {
      clearTimeout(autoRemoveId);
      removeToast(toast);
    });
  }

  function removeToast(toast) {
    toast.classList.add('removing');
    toast.addEventListener('transitionend', () => {
      toast.remove();
    });
  }

  // ==========================================================================
  // MULTIPLE IMAGES UPLOAD, DRAG DROP & PASTE
  // ==========================================================================
  // Trigger file browser when container is clicked
  uploadContainer.addEventListener('click', () => {
    imageInput.click();
  });

  // Handle file select via browser
  imageInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    processMultipleFiles(files);
    imageInput.value = ''; // Reset input to allow selecting same files again
  });

  // Drag & Drop event listeners
  ['dragenter', 'dragover'].forEach(eventName => {
    uploadContainer.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      uploadContainer.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    uploadContainer.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      uploadContainer.classList.remove('dragover');
    }, false);
  });

  // Handle file drop
  uploadContainer.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = Array.from(dt.files);
    processMultipleFiles(files);
  }, false);

  // Handle image pasting (Ctrl + V) from clipboard
  document.addEventListener('paste', (e) => {
    const items = (e.clipboardData || e.originalEvent.clipboardData).items;
    const imageFiles = [];
    
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        
        // Generate custom timestamp filename
        const now = new Date();
        const timestamp = now.getFullYear() +
                          String(now.getMonth() + 1).padStart(2, '0') +
                          String(now.getDate()).padStart(2, '0') + "_" +
                          String(now.getHours()).padStart(2, '0') +
                          String(now.getMinutes()).padStart(2, '0') +
                          String(now.getSeconds()).padStart(2, '0') + "_" + i;
        const fileName = `Clipboard_${timestamp}.png`;
        
        const renamedFile = new File([file], fileName, { type: file.type });
        imageFiles.push(renamedFile);
      }
    }
    
    if (imageFiles.length > 0) {
      processMultipleFiles(imageFiles);
      e.preventDefault(); // Swallows the paste since it's an image
    }
  });

  // Process selected image files
  function processMultipleFiles(files) {
    if (!files || files.length === 0) return;

    let addedCount = 0;
    let errors = [];

    files.forEach(file => {
      // Check file type
      if (!file.type.startsWith('image/')) {
        errors.push(`File "${file.name}" không đúng định dạng ảnh.`);
        return;
      }

      // Check file size (limit 4MB)
      const maxSize = 4 * 1024 * 1024; // 4MB
      if (file.size > maxSize) {
        errors.push(`Ảnh "${file.name}" dung lượng vượt quá 4MB.`);
        return;
      }

      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        // Prevent duplicate images
        const isDuplicate = selectedImages.some(img => img.content === reader.result);
        if (!isDuplicate) {
          selectedImages.push({
            name: file.name,
            content: reader.result
          });
          renderPreviewGrid();
          addedCount++;
        }
      };
    });

    // Show result toasts
    setTimeout(() => {
      if (addedCount > 0) {
        showToast('Đã thêm ảnh', `Đã đính kèm thêm ${addedCount} ảnh thành công.`, 'success');
      }
      if (errors.length > 0) {
        showToast('Lỗi đính kèm', errors.join('<br>'), 'error');
      }
    }, 400);
  }

  // Render preview Grid
  function renderPreviewGrid() {
    uploadPreviewGrid.innerHTML = '';
    
    if (selectedImages.length === 0) {
      uploadPreviewGrid.classList.add('hidden');
      return;
    }

    uploadPreviewGrid.classList.remove('hidden');

    selectedImages.forEach((image, index) => {
      const item = document.createElement('div');
      item.className = 'upload-preview-item';
      item.innerHTML = `
        <img src="${image.content}" alt="${image.name}">
        <button type="button" class="btn-remove-preview" data-index="${index}" title="Xóa ảnh này">
          <i class="fa-solid fa-xmark"></i>
        </button>
      `;
      uploadPreviewGrid.appendChild(item);
    });

    // Bind remove button events
    uploadPreviewGrid.querySelectorAll('.btn-remove-preview').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const index = parseInt(btn.getAttribute('data-index'));
        removeImageAtIndex(index);
      });
    });
  }

  function removeImageAtIndex(index) {
    selectedImages.splice(index, 1);
    renderPreviewGrid();
    showToast('Đã xóa ảnh', 'Đã gỡ bỏ hình ảnh được chọn.', 'info');
  }

  function clearAllImages() {
    selectedImages = [];
    renderPreviewGrid();
  }

  // ==========================================================================
  // MODAL HANDLERS (Cài đặt)
  // ==========================================================================
  btnOpenSettings.addEventListener('click', () => {
    settingsModal.classList.remove('hidden');
    testResult.className = 'test-result-banner hidden';
  });

  btnCloseSettings.addEventListener('click', closeModal);

  // Close modal when clicking outside
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
      closeModal();
    }
  });

  function closeModal() {
    settingsModal.classList.add('hidden');
  }

  // Save Settings
  btnSaveSettings.addEventListener('click', () => {
    const url = sheetUrlInput.value.trim();
    if (!url) {
      showToast('Cảnh báo', 'Vui lòng không để trống URL.', 'error');
      return;
    }

    if (!url.startsWith('https://script.google.com/')) {
      showToast('Lỗi định dạng', 'URL phải bắt đầu bằng https://script.google.com/', 'error');
      return;
    }

    localStorage.setItem('googleScriptUrl', url);
    googleScriptUrl = url;
    updateConnectionStatus(true);
    showToast('Thành công', 'Đã lưu cấu hình Google Sheets URL.', 'success');
    closeModal();
  });

  // Test Connection
  btnTestConnection.addEventListener('click', async () => {
    const url = sheetUrlInput.value.trim();
    if (!url) {
      showTestResult('Vui lòng điền URL trước khi kiểm tra.', 'error');
      return;
    }

    btnTestConnection.disabled = true;
    btnTestConnection.textContent = 'Đang kiểm tra...';
    showTestResult('Đang gửi truy vấn kiểm tra kết nối...', 'info');

    try {
      const response = await fetch(url, { method: 'GET', mode: 'cors' });
      const resData = await response.json();

      if (resData.status === 'active') {
        showTestResult('Kết nối thành công! Script đã hoạt động chính xác.', 'success');
        showToast('Kết nối thành công', 'Google Sheets của bạn đã sẵn sàng nhận dữ liệu.', 'success');
      } else {
        showTestResult('Script phản hồi không hợp lệ hoặc cấu hình chưa đúng.', 'error');
      }
    } catch (error) {
      console.error(error);
      showTestResult('Không thể kết nối. Hãy chắc chắn bạn đã Deploy đúng cách dưới dạng Web App và cho phép "Anyone" truy cập.', 'error');
    } finally {
      btnTestConnection.disabled = false;
      btnTestConnection.textContent = 'Kiểm tra kết nối';
    }
  });

  function showTestResult(message, type) {
    testResult.className = `test-result-banner status-${type}`;
    let iconClass = 'fa-circle-info';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-circle-exclamation';
    
    testResult.innerHTML = `<i class="fa-solid ${iconClass}"></i><span>${message}</span>`;
    testResult.classList.remove('hidden');
  }

  // ==========================================================================
  // QUICK PASTE / DÁN NHANH PARSER
  // ==========================================================================
  if (quickPasteInput) {
    quickPasteInput.addEventListener('input', () => {
      const text = quickPasteInput.value;
      if (!text.trim()) return;

      const parsedData = parseQuickPasteText(text);
      let filledCount = 0;

      // Map keys from parsed object to DOM Input IDs
      const fieldMapping = {
        fullName: 'fullName',
        phone: 'phone',
        cccd: 'cccd',
        birthYear: 'birthYear',
        job: 'job',
        income: 'income',
        currentAddress: 'currentAddress',
        workingAddress: 'workingAddress',
        asset: 'asset',
        loanAmount: 'loanAmount',
        imei: 'imei',
        icloud: 'icloud'
      };

      Object.entries(fieldMapping).forEach(([apiKey, elementId]) => {
        const input = document.getElementById(elementId);
        if (input && parsedData[apiKey] !== undefined) {
          const newValue = parsedData[apiKey].trim();
          if (newValue && input.value !== newValue) {
            input.value = newValue;
            filledCount++;
            
            // Trigger input style update or validation clear
            const group = input.closest('.input-group');
            if (group) group.classList.remove('invalid');

            // Apply pulse animation to input wrapper
            const inputWrapper = input.closest('.input-wrapper');
            if (inputWrapper) {
              inputWrapper.classList.add('highlight-pulse');
              setTimeout(() => {
                inputWrapper.classList.remove('highlight-pulse');
              }, 1500);
            }
          }
        }
      });

      if (filledCount > 0) {
        showToast('Trích xuất thông tin', `Đã tự động điền ${filledCount} trường thông tin từ văn bản dán nhanh!`, 'success');
      }
    });
  }

  function parseQuickPasteText(text) {
    const data = {};
    const lines = text.split('\n');

    // Mảng chứa các biểu thức quy định cấu trúc quét
    const rules = [
      { key: 'fullName', regexes: [/tên kh(?:ách hàng)?\s*[:\-]?\s*(.*)/i, /họ (?:và )?tên\s*[:\-]?\s*(.*)/i, /tên\s*[:\-]\s*(.*)/i] },
      { key: 'phone', regexes: [/sđt\s*[:\-]?\s*([\d\s.-]+)/i, /số điện thoại\s*[:\-]?\s*([\d\s.-]+)/i, /điện thoại\s*[:\-]?\s*([\d\s.-]+)/i] },
      { key: 'cccd', regexes: [/số\s+cccd\s*[:\-]?\s*([\d\s.-]+)/i, /cccd\s*[:\-]?\s*([\d\s.-]+)/i, /số\s+cmnd\s*[:\-]?\s*([\d\s.-]+)/i, /cmnd\s*[:\-]?\s*([\d\s.-]+)/i] },
      { key: 'birthYear', regexes: [/sinh năm\s*[:\-]?\s*(\d{4})/i, /năm sinh\s*[:\-]?\s*(\d{4})/i] },
      { key: 'job', regexes: [/nghề nghiệp\s*[:\-]?\s*(.*)/i, /nghề\s*[:\-]?\s*(.*)/i, /công việc\s*[:\-]?\s*(.*)/i] },
      { key: 'income', regexes: [/thu nhập\s*[:\-]?\s*(.*)/i, /lương\s*[:\-]?\s*(.*)/i] },
      { key: 'currentAddress', regexes: [/đ\/c hiện tại\s*[:\-]?\s*(.*)/i, /địa chỉ hiện tại\s*[:\-]?\s*(.*)/i, /địa chỉ\s*[:\-]?\s*(.*)/i, /đc hiện tại\s*[:\-]?\s*(.*)/i] },
      { key: 'workingAddress', regexes: [/đ\/c làm việc\s*[:\-]?\s*(.*)/i, /địa chỉ làm việc\s*[:\-]?\s*(.*)/i, /nơi làm việc\s*[:\-]?\s*(.*)/i, /đc làm việc\s*[:\-]?\s*(.*)/i] },
      { key: 'asset', regexes: [/tài sản\s*[:\-]?\s*(.*)/i, /thiết bị\s*[:\-]?\s*(.*)/i] },
      { key: 'loanAmount', regexes: [/gói\s*vay\s*[:\-]?\s*(.*)/i, /khoản vay\s*[:\-]?\s*(.*)/i, /vay\s*[:\-]\s*(.*)/i] },
      { key: 'imei', regexes: [/imei\s*[:\-]?\s*([\d\s.-]+)/i] },
      { key: 'icloud', regexes: [/icloud\s*[:\-]?\s*(.*)/i, /icl\s*[:\-]?\s*(.*)/i] }
    ];

    lines.forEach(line => {
      const cleanLine = line.replace(/^[\s\-\*\•\+]+/, '').trim();
      if (!cleanLine) return;

      for (const rule of rules) {
        if (data[rule.key]) continue;

        for (const regex of rule.regexes) {
          const match = cleanLine.match(regex);
          if (match && match[1]) {
            data[rule.key] = match[1].trim();
            break;
          }
        }
      }
    });

    return data;
  }

  // ==========================================================================
  // FORM VALIDATION & SUBMIT
  // ==========================================================================
  const validationRules = {
    fullName: (value) => value.trim().length >= 2,
    phone: (value) => {
      const phoneRegex = /^(0[3|5|7|8|9])([0-9]{8})$/;
      return phoneRegex.test(value.trim());
    },
    email: (value) => {
      if (!value.trim()) return true;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(value.trim());
    },
    customerType: (value) => value !== ""
  };

  Object.keys(validationRules).forEach(fieldId => {
    const input = document.getElementById(fieldId);
    if (!input) return;
    
    input.addEventListener('input', () => {
      const group = input.closest('.input-group');
      if (validationRules[fieldId](input.value)) {
        group.classList.remove('invalid');
      }
    });
  });

  function validateForm() {
    let isValid = true;
    
    Object.keys(validationRules).forEach(fieldId => {
      const input = document.getElementById(fieldId);
      if (!input) return;
      
      const value = input.value;
      const group = input.closest('.input-group');
      
      if (!validationRules[fieldId](value)) {
        group.classList.add('invalid');
        isValid = false;
      } else {
        group.classList.remove('invalid');
      }
    });
    
    return isValid;
  }

  customerForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    // 1. Kiểm tra URL đã cấu hình
    if (!googleScriptUrl) {
      showToast('Chưa cấu hình', 'Vui lòng thiết lập Google Sheets URL trước khi gửi.', 'error');
      settingsModal.classList.remove('hidden');
      return;
    }

    // 2. Kiểm tra tính hợp lệ của Form
    if (!validateForm()) {
      showToast('Thông tin không hợp lệ', 'Vui lòng kiểm tra lại các trường bị báo đỏ.', 'error');
      return;
    }

    // 3. Trạng thái gửi
    setLoadingState(true);

    const formData = {
      fullName: document.getElementById('fullName').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      cccd: document.getElementById('cccd').value.trim(),
      birthYear: document.getElementById('birthYear').value.trim(),
      job: document.getElementById('job').value.trim(),
      income: document.getElementById('income').value.trim(),
      currentAddress: document.getElementById('currentAddress').value.trim(),
      workingAddress: document.getElementById('workingAddress').value.trim(),
      asset: document.getElementById('asset').value.trim(),
      loanAmount: document.getElementById('loanAmount').value.trim(),
      imei: document.getElementById('imei').value.trim(),
      icloud: document.getElementById('icloud').value.trim(),
      customerType: document.getElementById('customerType').value,
      notes: document.getElementById('notes').value.trim(),
      
      // Send array of images
      images: selectedImages // Array of { name: '...', content: '...' }
    };

    try {
      const response = await fetch(googleScriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(formData)
      });

      showToast('Đồng bộ thành công', 'Thông tin khách hàng và hình ảnh đã được lưu vào Google Sheet.', 'success');
      customerForm.reset();
      clearAllImages();
      if (quickPasteInput) quickPasteInput.value = '';
      
    } catch (error) {
      console.error(error);
      showToast('Gửi dữ liệu lỗi', 'Không thể gửi dữ liệu lên Google Sheets. Vui lòng kiểm tra lại cấu hình.', 'error');
    } finally {
      setLoadingState(false);
    }
  });

  function setLoadingState(isLoading) {
    if (isLoading) {
      btnSubmit.disabled = true;
      btnSubmitText.classList.add('hidden');
      btnSubmitSpinner.classList.remove('hidden');
    } else {
      btnSubmit.disabled = false;
      btnSubmitText.classList.remove('hidden');
      btnSubmitSpinner.classList.add('hidden');
    }
  }
});
