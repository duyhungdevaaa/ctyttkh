# Hướng Dẫn Kết Nối Google Sheets & Google Drive (Tải Nhiều Hình Ảnh)

Hệ thống của bạn hiện tại đã hỗ trợ đính kèm **nhiều hình ảnh cùng một lúc** (ví dụ: chụp mặt trước CCCD, mặt sau CCCD, ảnh chân dung, ảnh thiết bị, v.v.). Khi gửi form, Google Apps Script sẽ lưu toàn bộ các tệp ảnh vào Google Drive của bạn và ghi danh sách các đường dẫn liên kết (cách nhau bởi dấu xuống dòng) vào duy nhất ô **"Hình ảnh"** trên Google Sheet.

---

### Bước 1: Mở trình soạn thảo Google Apps Script
1. Mở file **Google Sheet (Trang tính)** bạn đang dùng.
2. Trên thanh menu trên cùng, chọn: **Tiện ích mở rộng (Extensions)** -> **Apps Script**.

---

### Bước 2: Dán mã lập trình xử lý nhiều hình ảnh
1. Xóa toàn bộ nội dung cũ trong khung soạn thảo.
2. Sao chép toàn bộ đoạn code mới dưới đây và dán vào:

```javascript
function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = JSON.parse(e.postData.contents);
    
    // Tạo dòng tiêu đề cột nếu Sheet của bạn chưa có dữ liệu nào
    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        "Thời gian", 
        "Họ tên", 
        "Số điện thoại", 
        "Số CCCD", 
        "Sinh năm", 
        "Nghề nghiệp", 
        "Thu nhập", 
        "Địa chỉ hiện tại", 
        "Địa chỉ làm việc", 
        "Tài sản (Thiết bị)", 
        "Gói vay", 
        "IMEI", 
        "iCloud", 
        "Hình ảnh", // Cột link chứa danh sách hình ảnh
        "Phân khúc", 
        "Ghi chú"
      ]);
    }
    
    var imageUrls = [];
    
    // Nếu có danh sách ảnh gửi lên
    if (data.images && data.images.length > 0) {
      // Mặc định lưu vào thư mục gốc của Google Drive
      var folder = DriveApp.getRootFolder();
      
      for (var i = 0; i < data.images.length; i++) {
        var img = data.images[i];
        try {
          // Phân tích và giải mã ảnh Base64
          var contentType = img.content.substring(5, img.content.indexOf(';'));
          var base64Data = img.content.substring(img.content.indexOf(',') + 1);
          var bytes = Utilities.base64Decode(base64Data);
          var blob = Utilities.newBlob(bytes, contentType, img.name);
          
          // Tạo file và cấp quyền chia sẻ xem công khai
          var file = folder.createFile(blob);
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          
          // Lưu link ảnh vào mảng danh sách
          imageUrls.push(file.getUrl());
        } catch (errUpload) {
          imageUrls.push("Lỗi tải ảnh '" + img.name + "': " + errUpload.toString());
        }
      }
    }
    
    // Nối các đường dẫn ảnh bằng dấu xuống dòng để hiển thị gọn gàng trong 1 ô Excel
    var imageUrlsString = imageUrls.join("\n");
    
    var timestamp = new Date();
    // Ghi dữ liệu vào hàng mới trên Sheet
    sheet.appendRow([
      timestamp,
      data.fullName,
      data.phone,
      data.cccd,
      data.birthYear,
      data.job,
      data.income,
      data.currentAddress,
      data.workingAddress,
      data.asset,
      data.loanAmount,
      data.imei,
      data.icloud,
      imageUrlsString, // Ghi danh sách link ảnh vào đây
      data.customerType,
      data.notes
    ]);
    
    return ContentService.createTextOutput(JSON.stringify({ "status": "success" }))
                         .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ "status": "error", "message": error.toString() }))
                         .setMimeType(ContentService.MimeType.JSON);
  }
}

// Hỗ trợ kiểm tra kết nối từ Web App
function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({ "status": "active" }))
                       .setMimeType(ContentService.MimeType.JSON);
}
```

3. Nhấn nút **Save (Lưu)** hình chiếc đĩa mềm hoặc nhấn `Ctrl + S`.

---

### Bước 3: Cập nhật bản Triển khai (Deploy)
Để áp dụng cập nhật xử lý mảng danh sách hình ảnh này:
1. Nhấn nút **Triển khai (Deploy)** ở góc trên bên phải -> Chọn **Quản lý bản triển khai (Manage deployments)**.
2. Nhấn vào biểu tượng **Cây bút (Chỉnh sửa)** bên cạnh bản triển khai Web App hiện tại của bạn.
3. Ở dòng **Phiên bản (Version)**, nhấn chọn **Phiên bản mới (New version)**.
4. Bấm nút **Triển khai (Deploy)** để hoàn tất.

---

### Bước 4: Kiểm tra hoạt động
Tải lại trang web (F5), bạn có thể thoải mái:
* Kéo thả cùng lúc nhiều ảnh vào khu vực tải ảnh.
* Nhấn chọn nhiều file ảnh trong hộp thoại chọn file.
* Nhấn **Ctrl+V** liên tục để dán nhiều ảnh chụp màn hình khác nhau.
Các ảnh sẽ được xếp thành lưới xem trước. Khi bấm **Đồng bộ lên Sheet**, tất cả chúng sẽ xuất hiện đầy đủ trong cùng 1 ô của dòng khách hàng đó trên Google Sheet!
