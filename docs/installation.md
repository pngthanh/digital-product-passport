# Tự vận hành DPP trên Monad Testnet

Dùng hướng dẫn này để tạo một hệ thống riêng trên máy với dữ liệu ban đầu trống. Người cài đặt kiểm soát tài khoản quản trị, ví nhận phí và các hợp đồng mới. Nếu chỉ muốn xem dữ liệu mẫu, dùng [demo tạm thời](local-demo.md).

## 1. Tạo cấu hình riêng

Cài Git, Node.js 22.13+, pnpm 10.28.0 và Docker Desktop. Mở PowerShell mới, để trống cổng 3000, 4000 và 5433. Nếu lệnh nào báo lỗi, dừng tại đó.

```powershell
git clone https://github.com/pngthanh/digital-product-passport.git
Set-Location digital-product-passport
pnpm install --frozen-lockfile
pnpm instance:init
git check-ignore .env
```

Lệnh cuối cần in `.env`. Lệnh khởi tạo tạo mật khẩu PostgreSQL, URL kết nối, khóa JWT, khóa registrar và mã bản cài. Không chia sẻ file này. Nếu đã có `.env`, lệnh dừng để giữ cấu hình cũ. Dùng thư mục clone mới cho một hệ thống mới.

Kiểm tra biến môi trường có thể ghi đè cấu hình. Lệnh sau chỉ in tên biến. Nếu có kết quả, kiểm tra từng biến trước khi tiếp tục.

```powershell
Get-ChildItem Env: | Where-Object Name -Match '^(DPP_|COMPOSE_|POSTGRES_|DATABASE_URL|TEST_DATABASE_URL|PRISMA_DATABASE|DEPLOYER_|REGISTRAR_|CHAIN_ID|RPC_|MONAD_|JWT_SECRET)|(_ADDRESS|_DEPLOY_BLOCK)$' | Select-Object Name
```

## 2. Tạo database và hợp đồng

```powershell
pnpm db:up
pnpm db:deploy
pnpm contracts:compile
```

Mỗi bản cài có tên dự án Docker và volume riêng. Nếu cổng 5433 bận, chọn cổng trống và sửa cùng lúc `POSTGRES_PORT`, `DATABASE_URL` và `TEST_DATABASE_URL` trước khi bật DB.

1. Chuẩn bị ví testnet do bạn kiểm soát, nạp MON thử nghiệm và cấu hình keystore theo [bước 7](../TECHNICAL_GUIDE.md#7-chuẩn-bị-ví-deploy). Xác nhận máy đang dùng đúng ví, nhất là khi đã từng cấu hình Hardhat. Không dùng ví chứa tài sản thật.
2. Làm [6 bước deploy](../TECHNICAL_GUIDE.md#8-deploy-6-bộ-contract-lên-monad-testnet). Sau mỗi bước, lưu địa chỉ và block vào `.env`. Đối chiếu địa chỉ Admin và Treasury in ở bước đầu với địa chỉ ví của bạn. Dừng nếu khác.
3. Giữ nguyên `DPP_INSTANCE` và thư mục `packages/contracts/ignition/deployments/instance-…` để tiếp tục cùng đợt triển khai khi gặp lỗi. Các hồ sơ `chain-10143…` có sẵn thuộc lần triển khai trước. Chỉ người bảo trì bản cũ đã xác minh hồ sơ và ví mới dùng `DPP_INSTANCE=legacy`.

## 3. Tạo Admin đầu tiên

Chạy `pnpm dev`. Đợi [trạng thái hệ thống](http://localhost:3000/system/status) báo sẵn sàng. Giữ dịch vụ trong mạng riêng khi khởi tạo. Mở [trang chủ](http://localhost:3000), chọn **Tạo tài khoản** và tự đặt email, mật khẩu. Không chạy seed.

Mở PowerShell thứ hai tại gốc dự án. Dùng đúng email vừa đăng ký và chỉ cấp quyền cho tài khoản do chính bạn vừa tạo.

```powershell
$email = Read-Host "Email Admin"
pnpm --filter @dpp/api admin:grant $email
```

Đăng xuất rồi đăng nhập lại. Mở **Tài khoản → Liên kết MetaMask**. Chọn ví deploy, kiểm tra mạng Monad Testnet (10143), ký thông điệp và xác nhận giao dịch. Chờ ví hoạt động. Xem [cấu hình mạng và cách dùng ví khác](../TECHNICAL_GUIDE.md#10-thêm-monad-testnet-vào-metamask).

Quyền trong DB cho phép vào trang quản trị. Quyền trên PartyRegistry cho phép ký duyệt. Việc cấp hay thu quyền trong DB không thay đổi quyền trên blockchain.

## 4. Kiểm tra và chạy lại

- Mở [Quản trị](http://localhost:3000/admin), kiểm tra ví liên kết và ví nhận phí trong [Doanh nghiệp](http://localhost:3000/admin/organizations).
- Thử đăng ký tài khoản thường trong cửa sổ riêng và kiểm tra tài khoản đó không có quyền Admin.
- Lần sau chạy `pnpm db:up` rồi `pnpm dev`. Không khởi tạo lại khóa hoặc deploy lại.
- Sao lưu riêng DB, thư mục upload, cấu hình, hồ sơ Ignition và thông tin khôi phục ví. Giữ bí mật ngoài Git. Lệnh `pnpm dev` phục vụ phát triển và thử nghiệm trên máy. Triển khai dịch vụ công khai cần cấu hình vận hành riêng.
