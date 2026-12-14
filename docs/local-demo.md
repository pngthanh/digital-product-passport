# Chạy Digital Product Passport từ bản clone mới

[English overview](../README.md) · [Cấu hình chi tiết và Monad](../TECHNICAL_GUIDE.md) · [Kịch bản sau khi có dữ liệu](demo-kich-ban.md)

Mục tiêu là mở hộ chiếu của laptop mẫu trên máy Windows. Dùng PowerShell ở thư mục gốc dự án. Mỗi khối lệnh chỉ chạy khi bước trước đã thành công. Lần cài thư viện và tải trình biên dịch có thể cần Internet.

## Chạy nhanh từ bản clone mới

Mở Docker Desktop, dùng Node 22.13+ và pnpm 10.28.0. Để trống cổng 3000, 4000 và 8545.

```powershell
git clone https://github.com/pngthanh/digital-product-passport.git
Set-Location digital-product-passport
pnpm install --frozen-lockfile
pnpm demo
```

Mở đường dẫn sau chữ Ready để xem laptop ABC-2026-000128. Không cần nhập khóa, tạo .env hay mở MetaMask. Ctrl+C dừng phiên và bỏ dữ liệu tạm. Lần sau chỉ cần chạy lại `pnpm demo`. Để kiểm tra tự động rồi thoát, dùng `pnpm demo --check`. Nếu cần tự đăng nhập và ký giao dịch, dùng hướng dẫn thủ công bên dưới.

## Đăng nhập bản demo

Giữ terminal chạy `pnpm demo`. Mở [Đăng nhập](http://localhost:3000/login), dùng email dưới đây và mật khẩu chung được tạo riêng mỗi phiên. Chạy trực tiếp trong terminal để thấy mật khẩu. Khi chuyển vai trò, đăng xuất trước. Tránh chia sẻ ảnh terminal.

| Ví Hardhat | Email                    | Dùng thử                                                                |
| ---------- | ------------------------ | ----------------------------------------------------------------------- |
| #0         | admin@demo.dpp.vn        | Mở [Quản trị](http://localhost:3000/admin), xem doanh nghiệp và nhật ký |
| #1         | sanxuat@abc.demo.vn      | Nhà sản xuất                                                            |
| #2         | cuahang@abc.demo.vn      | Cửa hàng                                                                |
| #3         | baohanh@abc.demo.vn      | Trung tâm bảo hành                                                      |
| #4         | nguoidung.a@demo.dpp.vn  | Chủ sở hữu laptop                                                       |
| #5         | nguoimua.b@demo.dpp.vn   | Người mua                                                               |
| #6         | taikhoan.gia@demo.dpp.vn | Thử trường hợp tài khoản không có quyền                                 |

Cả 7 ví đã liên kết. Bạn có thể đăng nhập và xem dữ liệu ngay. Nếu cần ký giao dịch, dừng demo và dùng cách thủ công bên dưới để truy cập ví thử của Hardhat. Không chạy `admin:grant` từ terminal khác để sửa phiên demo nhanh vì lệnh đó dùng database trong cấu hình riêng của terminal.

## Chọn đúng môi trường

| Mục tiêu                         | Yêu cầu                                                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Đọc kiến trúc và xem ca kiểm thử | Chỉ cần GitHub. Bắt đầu với [VER-01](../apps/api/test/verification/verification.e2e-spec.ts).                                         |
| Xem hộ chiếu mẫu trên máy        | Làm các bước 1–6 bên dưới. Hardhat cung cấp tài khoản thử. Không cần ví cá nhân, MON, tài khoản RPC hay API key trình khám phá block. |
| Tự ký giao dịch bằng giao diện   | Thêm MetaMask và dùng tài khoản thử riêng đúng vai trò.                                                                               |
| Triển khai lên Monad Testnet     | Đọc mục cuối. Không trộn dữ liệu hai mạng.                                                                                            |

## 1. Lấy mã nguồn

Cần Git, Node.js 22.13 trở lên (ưu tiên Node 22 theo `.nvmrc`), pnpm 10.28.0 và Docker Desktop chạy Linux containers. Nếu đã clone và đang ở thư mục chứa `package.json` của DPP, bỏ qua hai dòng đầu.

```powershell
git clone https://github.com/pngthanh/digital-product-passport.git
Set-Location digital-product-passport
node -v
pnpm -v
docker version --format '{{.Server.Version}}'
docker compose version
docker ps -a --filter "name=^/dpp-postgres$" --format "{{.Names}} {{.Status}}"
docker volume ls --filter "label=com.docker.compose.project=dpp"
Get-NetTCPConnection -LocalPort 3000,4000,5433,8545 -State Listen -ErrorAction SilentlyContinue
```

Nếu có dịch vụ khác giữ cổng, xác định chủ sở hữu trước khi tiếp tục. Nếu đã có container hoặc volume DPP, kiểm tra cấu hình cũ trước khi dùng Compose. Xóa thư mục source không xóa dữ liệu Docker. Đừng thay mật khẩu một volume đang tồn tại bằng cách sửa file mẫu.

## 2. Tạo cấu hình local

Chỉ tạo `.env` khi chưa có file này. Dùng một file ở gốc monorepo. Giữ nguyên file mẫu.

```powershell
if (!(Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
git check-ignore .env
pnpm install --frozen-lockfile
```

Lệnh kiểm tra Git phải in ra `.env`. Mở file bằng trình soạn thảo. **Thay giá trị của dòng đã có**, tránh khai báo cùng biến hai lần. Đặt ba dòng sau cho Hardhat.

```dotenv
CHAIN_ID=31337
RPC_URL=http://127.0.0.1:8545
RPC_FALLBACK_URL=
```

Tạo hai giá trị riêng ngay trên máy. Các lệnh sau in bí mật ra terminal. Không chia sẻ ảnh, log hoặc nội dung file.

```powershell
pnpm --filter @dpp/api secret:new
pnpm --filter @dpp/api registrar:new
```

| Biến                                                                              | Nguồn và cách dùng                                                                                                                                        |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `JWT_SECRET`                                                                      | Chép dòng cùng tên từ lệnh đầu. API dùng để ký token đăng nhập.                                                                                           |
| `REGISTRAR_SIGNER_PRIVATE_KEY`                                                    | Chép dòng cùng tên từ lệnh thứ hai trước khi deploy. Dòng địa chỉ đi kèm chỉ để đối chiếu. Giữ nguyên khóa trong suốt vòng đời bộ contract.               |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`              | Compose đọc khi khởi tạo. Với máy mới dùng cấu hình phát triển từ file mẫu trên localhost. Nếu thay thông tin đăng nhập, sửa cả hai URL kết nối cho khớp. |
| `DATABASE_URL`                                                                    | Đổi riêng phần tên DB cuối URL từ `/dpp` thành `/dpp_demo` cho bước 3. Giữ nguyên phần đầu và cổng 5433 nếu dùng mặc định.                                |
| `TEST_DATABASE_URL`                                                               | Giữ đích `/dpp_test` riêng. Không trỏ test vào dữ liệu ứng dụng.                                                                                          |
| `DEPLOYER_PRIVATE_KEY`, `MONAD_TESTNET_RPC_URL`, `ETHERSCAN_API_KEY`, `SOLC_PATH` | Để trống cho demo local thông thường. Hardhat dùng tài khoản thử số 0 để deploy.                                                                          |
| `PUBLIC_WEB_URL`                                                                  | Để trống khi mở trên cùng máy. Địa chỉ localhost trên điện thoại sẽ trỏ về chính điện thoại.                                                              |
| Các dòng `*_ADDRESS` và `*_DEPLOY_BLOCK`                                          | Để trống trước khi deploy mới, điền sau từng lệnh ở bước 4.                                                                                               |

## 3. Dựng dữ liệu tách biệt

Lệnh dưới giả định Compose mặc định, user PostgreSQL là `dpp` và tên mới `dpp_demo` chưa được dùng. Kiểm tra terminal không có biến môi trường cũ ghi đè cấu hình.

```powershell
Get-ChildItem Env: | Where-Object Name -in 'DATABASE_URL','PRISMA_DATABASE','CHAIN_ID','RPC_URL' | Select-Object Name
```

Nếu có tên biến, mở terminal sạch hoặc xác minh chúng trước. Chỉ tiếp tục với đúng môi trường DPP local.

```powershell
pnpm db:up
docker exec dpp-postgres createdb -U dpp dpp_demo
```

Nếu cơ sở dữ liệu đã tồn tại, **dừng**. Dùng tên mới cho cả lệnh tạo và phần cuối `DATABASE_URL` để giữ nguyên dữ liệu cũ. Khi DB mới đã tạo, kiểm tra lại đích rồi chạy:

```powershell
pnpm db:deploy
pnpm contracts:compile
```

Prisma phải báo đúng DB demo. Với kiểm thử E2E, chuẩn bị thêm DB test theo hướng dẫn kỹ thuật.

## 4. Khởi chạy blockchain và lấy địa chỉ

**Terminal A** chạy lệnh dưới và giữ cửa sổ mở. Các khóa Hardhat được in ra là tài khoản thử công khai, chỉ dùng trong môi trường local.

```powershell
pnpm --filter @dpp/contracts node
```

**Terminal B** mở tại gốc DPP. Chạy từng hàng theo thứ tự. Sau mỗi hàng, tìm phần kết quả có tên biến, thay vào `.env` và lưu trước khi chạy hàng kế tiếp. Không gõ lại tiền tố lệnh vào file.

| Lệnh PowerShell                                         | Các dòng nhận từ kết quả                                                                |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `pnpm --filter @dpp/contracts deploy:local`             | `PARTY_REGISTRY_ADDRESS`, `PARTY_REGISTRY_DEPLOY_BLOCK`                                 |
| `pnpm --filter @dpp/contracts deploy:products:local`    | `PRODUCT_PASSPORT_ADDRESS`, `PRODUCT_PASSPORT_DEPLOY_BLOCK`, `WARRANTY_MANAGER_ADDRESS` |
| `pnpm --filter @dpp/contracts deploy:services:local`    | `SERVICE_TICKET_MANAGER_ADDRESS`, `SERVICE_TICKET_MANAGER_DEPLOY_BLOCK`                 |
| `pnpm --filter @dpp/contracts deploy:inspections:local` | `INSPECTION_REGISTRY_ADDRESS`, `INSPECTION_REGISTRY_DEPLOY_BLOCK`                       |
| `pnpm --filter @dpp/contracts deploy:transfers:local`   | `OWNERSHIP_TRANSFER_ADDRESS`, `OWNERSHIP_TRANSFER_DEPLOY_BLOCK`                         |
| `pnpm --filter @dpp/contracts deploy:lifecycle:local`   | `PRODUCT_LIFECYCLE_ADDRESS`, `PRODUCT_LIFECYCLE_DEPLOY_BLOCK`                           |

Kết quả gồm **7 địa chỉ contract và 6 mốc quét**. WarrantyManager đi cùng ProductPassport. Không dùng địa chỉ ví cá nhân thay địa chỉ contract. Mốc block cho Worker biết nên bắt đầu đọc log ở đâu.

## 5. Bật ứng dụng và tạo dữ liệu

Giữ A chạy. Trong B:

```powershell
pnpm dev
```

Đợi Web, API và Worker sẵn sàng. Mở [trạng thái hệ thống](http://localhost:3000/system/status). Kiểm tra PostgreSQL, blockchain và Indexer. Nếu Worker báo Monad, dừng bước này và kiểm tra lại chain ID.

### Chọn cách thử Admin trên Hardhat

**Tạo Admin của bạn trên DB mới** — bỏ qua phần seed. Đăng ký trên web, sau đó mở terminal C ở gốc dự án. Kiểm tra `DATABASE_URL` trỏ tới DB local vừa tạo. Nhập đúng email đã đăng ký.

```powershell
$email = Read-Host "Email Admin"
pnpm --filter @dpp/api admin:grant $email
```

Đăng xuất và đăng nhập lại. Lệnh trên cấp quyền quản trị ứng dụng. Để duyệt doanh nghiệp trên blockchain, dùng ví deploy #0 của phiên Hardhat này. Nếu cần cấp quyền cho ví thử khác, dùng địa chỉ công khai của ví đó và kiểm tra lại địa chỉ trước khi xác nhận.

```powershell
$env:NEW_ADMIN_WALLET = Read-Host "Dia chi cong khai cua vi thu"
pnpm --filter @dpp/contracts admin-role:local
Remove-Item Env:NEW_ADMIN_WALLET
```

**Dùng Admin mẫu** — chạy phần seed bên dưới trước. Đăng nhập bằng `admin@demo.dpp.vn`. Ví #0 đã gắn với tài khoản này. Không liên kết lại với tài khoản khác.

### Kết nối MetaMask để ký

1. Dùng hồ sơ trình duyệt riêng cho thử nghiệm. Thêm mạng Hardhat Local, RPC `http://127.0.0.1:8545`, chain ID `31337`, ký hiệu `MON` theo cấu hình dự án. Để trống explorer.
2. Trong MetaMask, nhập tài khoản thử bằng khóa của đúng số ví từ terminal A. Khóa mặc định Hardhat công khai. Chỉ dùng các ví này trên mạng local, tuyệt đối không gửi tài sản thật vào đó.
3. Mở [web local](http://localhost:3000). Với tài khoản mới, vào **Tài khoản → Liên kết MetaMask**, kiểm tra địa chỉ và mạng, ký thông điệp rồi xác nhận giao dịch. Đợi trạng thái ví hoạt động. Với tài khoản seed, chọn đúng ví sẵn có khi ký.
4. Mở [Quản trị doanh nghiệp](http://localhost:3000/admin/organizations). Nếu thiếu menu, kiểm tra tài khoản và đăng nhập lại. Nếu giao dịch bị từ chối do quyền, kiểm tra ví đang chọn và quyền trên PartyRegistry.

### Seed khi chọn Admin mẫu

**Terminal C** tại gốc DPP. Chỉ chạy một lần trên DB demo mới và chain 31337. Nhập mật khẩu riêng cho demo, ít nhất 10 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt. Ghi nhớ mật khẩu để đăng nhập các tài khoản mẫu. Đóng terminal C sau buổi demo để kết thúc phiên.

```powershell
$demo = Read-Host "Mật khẩu demo" -AsSecureString
$env:DEMO_PASSWORD = [System.Net.NetworkCredential]::new("", $demo).Password
pnpm --filter @dpp/api demo:seed
```

## 6. Xác nhận kết quả

Script tạo 7 tài khoản, 3 doanh nghiệp và laptop mẫu `ABC-2026-000128`. Mở link hộ chiếu do script in ra. Serial của laptop khác mã tra cứu công khai 12 ký tự. Đối chiếu các mục hồ sơ và lịch sử giao dịch. Xem [kịch bản demo](demo-kich-ban.md) để thử các vai trò.

- **Tài khoản đã có** — seed cần DB mới. Nếu đã có dữ liệu mẫu, dùng lại link hồ sơ. Đừng tự động reset.
- **RPC không phản hồi** — kiểm tra A và cổng 8545. Nếu A đã đóng, trạng thái chain local có thể đã mất. Dùng DB demo mới và deploy lại trên chain mới.
- **Thiếu quyền ký** — kiểm tra địa chỉ registrar tương ứng với khóa đã dùng khi deploy PartyRegistry. Tạo khóa mới không tự cấp vai trò trên contract cũ.

## Nếu cần Monad Testnet

Mạng này dùng chain ID `10143`. Đọc [các bước 7–11](../TECHNICAL_GUIDE.md#7-chuẩn-bị-ví-deploy) cho ví deploy, keystore, phí gas và vai trò Admin. Lấy cấu hình RPC mặc định từ file mẫu. Một endpoint riêng có thể yêu cầu tài khoản của nhà cung cấp.

### Nguồn cấu hình Monad

| Biến                                         | Lấy ở đâu                                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `CHAIN_ID`, `RPC_URL`, `RPC_FALLBACK_URL`    | Dùng cấu hình Monad trong `.env.example` với chain ID `10143`. Nếu dùng RPC riêng, lấy URL mạng testnet từ nhà cung cấp. |
| `MONAD_TESTNET_RPC_URL`                      | RPC tùy chọn cho Hardhat khi deploy. Để trống để dùng mặc định của dự án.                                                |
| `DEPLOYER_PRIVATE_KEY`                       | Dùng ví testnet riêng có MON thử nghiệm. Lưu bằng Hardhat keystore theo bước 7.                                          |
| `JWT_SECRET`, `REGISTRAR_SIGNER_PRIVATE_KEY` | Tạo riêng cho môi trường này bằng hai lệnh ở mục 2 trước khi deploy.                                                     |
| `*_ADDRESS`, `*_DEPLOY_BLOCK`                | Chép kết quả từng lệnh deploy Monad ở bước 8.                                                                            |
| `ETHERSCAN_API_KEY`                          | Chỉ cần khi dùng dịch vụ xác minh yêu cầu khóa. Lấy trong tài khoản dịch vụ tương ứng.                                   |

Nếu khôi phục hệ thống trước đây, cần đối chiếu địa chỉ contract, mốc quét, quyền registrar, DB và các tệp lưu ngoài chain. Việc còn ví MetaMask không khôi phục các dữ liệu đó. Không triển khai lại hoặc đổi khóa chỉ để xem demo.
