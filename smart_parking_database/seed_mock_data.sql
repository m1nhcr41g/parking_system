USE SmartParkingDB;
GO

-- Demo accounts all use the password: Demo123
-- Run Iquerry.sql first so the database schema and later migrations exist.
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.users WHERE id = '10000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.users (id, full_name, email, phone, password, role, status, wallet_balance)
        VALUES ('10000000-0000-0000-0000-000000000001', N'Quản trị viên Demo', 'admin.demo@gmail.com', '0900000001',
                '$2b$10$YigPaLYw9hdQvvN7SFQPTeBTP87i0Ts5nqroO40DJ6mW3EcE/Fu4e', 'ADMIN', 'ACTIVE', 500000);

    IF NOT EXISTS (SELECT 1 FROM dbo.users WHERE id = '10000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.users (id, full_name, email, phone, password, role, status, wallet_balance)
        VALUES ('10000000-0000-0000-0000-000000000002', N'Nhân viên Demo', 'staff.demo@gmail.com', '0900000002',
                '$2b$10$YigPaLYw9hdQvvN7SFQPTeBTP87i0Ts5nqroO40DJ6mW3EcE/Fu4e', 'STAFF', 'ACTIVE', 0);

    IF NOT EXISTS (SELECT 1 FROM dbo.users WHERE id = '10000000-0000-0000-0000-000000000003')
        INSERT INTO dbo.users (id, full_name, email, phone, password, role, status, wallet_balance)
        VALUES ('10000000-0000-0000-0000-000000000003', N'Khách hàng Demo', 'customer.demo@gmail.com', '0900000003',
                '$2b$10$YigPaLYw9hdQvvN7SFQPTeBTP87i0Ts5nqroO40DJ6mW3EcE/Fu4e', 'CUSTOMER', 'ACTIVE', 250000);

    IF NOT EXISTS (SELECT 1 FROM dbo.users WHERE id = '10000000-0000-0000-0000-000000000004')
        INSERT INTO dbo.users (id, full_name, email, phone, password, role, status, wallet_balance)
        VALUES ('10000000-0000-0000-0000-000000000004', N'Khách hàng thứ hai', 'customer2.demo@gmail.com', '0900000004',
                '$2b$10$YigPaLYw9hdQvvN7SFQPTeBTP87i0Ts5nqroO40DJ6mW3EcE/Fu4e', 'CUSTOMER', 'ACTIVE', 0);

    IF NOT EXISTS (SELECT 1 FROM dbo.staff_profiles WHERE id = '20000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.staff_profiles (id, user_id, employee_id, department)
        VALUES ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'DEMO-STAFF-001', N'Vận hành bãi đỗ');

    IF NOT EXISTS (SELECT 1 FROM dbo.vehicles WHERE id = '30000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.vehicles (id, plate_number, type, brand, model, color, manufacture_year, verify_status, status)
        VALUES ('30000000-0000-0000-0000-000000000001', '51A-123.45', 'CAR', N'Toyota', N'Vios', N'Trắng', 2022, 'VERIFIED', 'ACTIVE');

    IF NOT EXISTS (SELECT 1 FROM dbo.vehicles WHERE id = '30000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.vehicles (id, plate_number, type, brand, model, color, manufacture_year, verify_status, status)
        VALUES ('30000000-0000-0000-0000-000000000002', '59X1-678.90', 'MOTORBIKE', N'Honda', N'Air Blade', N'Đen', 2023, 'VERIFIED', 'ACTIVE');

    IF NOT EXISTS (SELECT 1 FROM dbo.vehicles WHERE id = '30000000-0000-0000-0000-000000000003')
        INSERT INTO dbo.vehicles (id, plate_number, type, brand, model, color, manufacture_year, verify_status, status)
        VALUES ('30000000-0000-0000-0000-000000000003', '30A-456.78', 'CAR', N'Honda', N'City', N'Xám', 2021, 'PENDING', 'ACTIVE');

    IF NOT EXISTS (SELECT 1 FROM dbo.vehicle_owners WHERE user_id = '10000000-0000-0000-0000-000000000003' AND vehicle_id = '30000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.vehicle_owners (id, user_id, vehicle_id, driver_role)
        VALUES ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 'OWNER');

    IF NOT EXISTS (SELECT 1 FROM dbo.vehicle_owners WHERE user_id = '10000000-0000-0000-0000-000000000003' AND vehicle_id = '30000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.vehicle_owners (id, user_id, vehicle_id, driver_role)
        VALUES ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002', 'OWNER');

    IF NOT EXISTS (SELECT 1 FROM dbo.vehicle_owners WHERE user_id = '10000000-0000-0000-0000-000000000004' AND vehicle_id = '30000000-0000-0000-0000-000000000003')
        INSERT INTO dbo.vehicle_owners (id, user_id, vehicle_id, driver_role)
        VALUES ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000003', 'OWNER');

    IF NOT EXISTS (SELECT 1 FROM dbo.credentials WHERE id = '50000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.credentials (id, vehicle_id, type, secure_token, status, expired_at)
        VALUES ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'QR_CODE', 'DEMO-QR-CAR-001', 'ACTIVE', DATEADD(year, 1, GETDATE()));

    IF NOT EXISTS (SELECT 1 FROM dbo.credentials WHERE id = '50000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.credentials (id, vehicle_id, type, secure_token, status, expired_at)
        VALUES ('50000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'BARCODE', 'DEMO-BARCODE-BIKE-001', 'ACTIVE', DATEADD(year, 1, GETDATE()));

    IF NOT EXISTS (SELECT 1 FROM dbo.smart_passes WHERE id = '60000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.smart_passes (id, vehicle_id, credential_id, status, auto_pay)
        VALUES ('60000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'ACTIVE', 1);

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_lots WHERE id = '70000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.parking_lots (id, name, address, opening_hours, status)
        VALUES ('70000000-0000-0000-0000-000000000001', N'Bãi xe Demo Quận 1', N'123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh', '00:00-23:59', 'ACTIVE');

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_areas WHERE id = '71000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.parking_areas (id, parking_lot_id, name, capacity, vehicle_type)
        VALUES ('71000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', N'Khu ô tô', 20, 'CAR');

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_areas WHERE id = '71000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.parking_areas (id, parking_lot_id, name, capacity, vehicle_type)
        VALUES ('71000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000001', N'Khu xe máy', 50, 'MOTORBIKE');

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_slots WHERE id = '72000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.parking_slots (id, parking_area_id, code, status)
        VALUES ('72000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000001', 'CAR-001', 'OCCUPIED');

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_slots WHERE id = '72000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.parking_slots (id, parking_area_id, code, status)
        VALUES ('72000000-0000-0000-0000-000000000002', '71000000-0000-0000-0000-000000000001', 'CAR-002', 'RESERVED');

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_slots WHERE id = '72000000-0000-0000-0000-000000000003')
        INSERT INTO dbo.parking_slots (id, parking_area_id, code, status)
        VALUES ('72000000-0000-0000-0000-000000000003', '71000000-0000-0000-0000-000000000001', 'CAR-003', 'AVAILABLE');

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_slots WHERE id = '72000000-0000-0000-0000-000000000004')
        INSERT INTO dbo.parking_slots (id, parking_area_id, code, status)
        VALUES ('72000000-0000-0000-0000-000000000004', '71000000-0000-0000-0000-000000000002', 'MOTO-001', 'AVAILABLE');

    IF NOT EXISTS (SELECT 1 FROM dbo.pricing_rules WHERE id = '73000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.pricing_rules (id, parking_lot_id, vehicle_type, first_hour_fee, next_hour_fee, max_daily_fee)
        VALUES ('73000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', 'CAR', 20000, 10000, 150000);

    IF NOT EXISTS (SELECT 1 FROM dbo.pricing_rules WHERE id = '73000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.pricing_rules (id, parking_lot_id, vehicle_type, first_hour_fee, next_hour_fee, max_daily_fee)
        VALUES ('73000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000001', 'MOTORBIKE', 5000, 3000, 40000);

    IF NOT EXISTS (SELECT 1 FROM dbo.subscription_plans WHERE id = '74000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.subscription_plans (id, name, duration, price, vehicle_type, status)
        VALUES ('74000000-0000-0000-0000-000000000001', N'Gói tháng ô tô Demo', 'MONTHLY', 1500000, 'CAR', 'ACTIVE');

    IF NOT EXISTS (SELECT 1 FROM dbo.subscription_plans WHERE id = '74000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.subscription_plans (id, name, duration, price, vehicle_type, status)
        VALUES ('74000000-0000-0000-0000-000000000002', N'Gói tháng xe máy Demo', 'MONTHLY', 300000, 'MOTORBIKE', 'ACTIVE');

    IF NOT EXISTS (SELECT 1 FROM dbo.service_subscriptions WHERE id = '74500000-0000-0000-0000-000000000001')
        INSERT INTO dbo.service_subscriptions (id, user_id, vehicle_id, plan_id, start_date, end_date, status, auto_renew)
        VALUES ('74500000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003',
                '30000000-0000-0000-0000-000000000002', '74000000-0000-0000-0000-000000000002',
                DATEADD(day, -5, GETDATE()), DATEADD(day, 25, GETDATE()), 'ACTIVE', 1);

    IF NOT EXISTS (SELECT 1 FROM dbo.bookings WHERE id = '75000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.bookings (id, user_id, vehicle_id, slot_id, start_time, end_time, estimated_fee, status)
        VALUES ('75000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003',
                '30000000-0000-0000-0000-000000000001', '72000000-0000-0000-0000-000000000002',
                DATEADD(day, 1, GETDATE()), DATEADD(hour, 26, GETDATE()), 30000, 'CONFIRMED');

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_sessions WHERE id = '76000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.parking_sessions (id, parking_lot_id, slot_id, vehicle_id, entry_time, total_fee, access_method, status)
        VALUES ('76000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001',
                '72000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001',
                DATEADD(hour, -1, GETDATE()), 0, 'LICENSE_PLATE', 'ACTIVE');

    IF NOT EXISTS (SELECT 1 FROM dbo.parking_sessions WHERE id = '76000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.parking_sessions (id, parking_lot_id, guest_plate, entry_time, exit_time, total_fee, access_method, status)
        VALUES ('76000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000001',
                '51H-999.99', DATEADD(day, -1, GETDATE()), DATEADD(hour, -22, GETDATE()), 30000, 'MANUAL_ENTRY', 'COMPLETED');

    IF NOT EXISTS (SELECT 1 FROM dbo.payments WHERE id = '77000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.payments (id, user_id, type, amount, status, method, session_id)
        VALUES ('77000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003',
                'GUEST_PARKING', 30000, 'PAID', 'WALLET', '76000000-0000-0000-0000-000000000002');

    IF NOT EXISTS (SELECT 1 FROM dbo.payments WHERE id = '77000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.payments (id, user_id, type, amount, status, method, booking_id)
        VALUES ('77000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003',
                'BOOKING', 30000, 'PENDING', 'PAYOS', '75000000-0000-0000-0000-000000000001');

    IF NOT EXISTS (SELECT 1 FROM dbo.payments WHERE id = '77000000-0000-0000-0000-000000000003')
        INSERT INTO dbo.payments (id, user_id, type, amount, status, method, subscription_id)
        VALUES ('77000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003',
                'SUBSCRIPTION', 300000, 'PAID', 'WALLET', '74500000-0000-0000-0000-000000000001');

    IF NOT EXISTS (SELECT 1 FROM dbo.invoices WHERE id = '78000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.invoices (id, invoice_number, user_id, payment_id, amount)
        VALUES ('78000000-0000-0000-0000-000000000001', 'DEMO-INV-0001', '10000000-0000-0000-0000-000000000003',
                '77000000-0000-0000-0000-000000000001', 30000);

    IF NOT EXISTS (SELECT 1 FROM dbo.access_logs WHERE id = '79000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.access_logs (id, user_id, plate_number, direction, method, result, reason, timestamp)
        VALUES ('79000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003',
                '51A-123.45', 'CHECK_IN', 'LICENSE_PLATE', 'ALLOW', N'Xe đã xác thực', DATEADD(hour, -1, GETDATE()));

    IF NOT EXISTS (SELECT 1 FROM dbo.access_logs WHERE id = '79000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.access_logs (id, user_id, plate_number, direction, method, result, reason)
        VALUES ('79000000-0000-0000-0000-000000000002', NULL, '00A-000.00', 'CHECK_IN', 'MANUAL_ENTRY', 'DENY', N'Không tìm thấy quyền truy cập');

    IF NOT EXISTS (SELECT 1 FROM dbo.incident_requests WHERE id = '80000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.incident_requests (id, user_id, vehicle_id, credential_id, type, status, note)
        VALUES ('80000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003',
                '30000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001',
                'GATE_ERROR', 'PENDING', N'Barie chưa mở sau khi quét mã QR.');

    IF NOT EXISTS (SELECT 1 FROM dbo.incident_requests WHERE id = '80000000-0000-0000-0000-000000000002')
        INSERT INTO dbo.incident_requests (id, user_id, vehicle_id, type, status, note, resolved_by, resolution_note)
        VALUES ('80000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003',
                '30000000-0000-0000-0000-000000000002', 'PAYMENT_ERROR', 'RESOLVED',
                N'Ứng dụng báo thanh toán thất bại nhưng ví đã bị trừ tiền.',
                '10000000-0000-0000-0000-000000000002', N'Đã kiểm tra và hoàn tiền vào ví.');

    IF NOT EXISTS (SELECT 1 FROM dbo.wallet_transactions WHERE id = '81000000-0000-0000-0000-000000000001')
        INSERT INTO dbo.wallet_transactions (id, user_id, amount, type, description)
        VALUES ('81000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003',
                250000, 'TOP_UP', N'Nạp tiền demo');

    COMMIT TRANSACTION;
    PRINT 'Mock data inserted successfully.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
