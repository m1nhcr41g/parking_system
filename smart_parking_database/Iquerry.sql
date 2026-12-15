IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'SmartParkingDB')
BEGIN
    CREATE DATABASE SmartParkingDB;
END
GO

USE SmartParkingDB;
GO
IF OBJECT_ID('dbo.users', 'U') IS NULL
CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    full_name NVARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER', 'STAFF', 'ADMIN')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'BLOCKED', 'DISABLED')),
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

IF OBJECT_ID('dbo.staff_profiles', 'U') IS NULL
CREATE TABLE staff_profiles (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(36) NOT NULL UNIQUE,
    employee_id VARCHAR(50) NOT NULL UNIQUE,
    department NVARCHAR(100) NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

IF OBJECT_ID('dbo.vehicles', 'U') IS NULL
CREATE TABLE vehicles (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    plate_number VARCHAR(20) NULL UNIQUE,
    type VARCHAR(20) NOT NULL CHECK (type IN ('CAR', 'MOTORBIKE', 'BICYCLE')),
    brand NVARCHAR(50) NULL,
    model NVARCHAR(50) NULL,
    color NVARCHAR(30) NULL,
    manufacture_year INT NULL,
    chassis_number VARCHAR(50) NULL,
    engine_number VARCHAR(50) NULL,
    verify_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (verify_status IN ('PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'EXPIRED')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
    status_reason NVARCHAR(MAX) NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE()
);

IF OBJECT_ID('dbo.vehicle_owners', 'U') IS NULL
CREATE TABLE vehicle_owners (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(36) NOT NULL,
    vehicle_id VARCHAR(36) NOT NULL,
    driver_role VARCHAR(20) NOT NULL DEFAULT 'OWNER' CHECK (driver_role IN ('OWNER', 'AUTHORIZED_DRIVER', 'FAMILY_MEMBER', 'EMPLOYEE', 'OTHER')),
    CONSTRAINT UQ_User_Vehicle UNIQUE (user_id, vehicle_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

IF OBJECT_ID('dbo.registration_documents', 'U') IS NULL
CREATE TABLE registration_documents (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    vehicle_id VARCHAR(36) NOT NULL,
    document_type NVARCHAR(50) NOT NULL,
    document_number VARCHAR(50) NOT NULL,
    owner_name NVARCHAR(100) NOT NULL,
    registration_date DATE NULL,
    issuing_authority NVARCHAR(100) NULL,
    file_url VARCHAR(500) NOT NULL,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

IF OBJECT_ID('dbo.verification_logs', 'U') IS NULL
CREATE TABLE verification_logs (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    vehicle_id VARCHAR(36) NOT NULL,
    reviewer_id VARCHAR(36) NOT NULL,
    status VARCHAR(20) NOT NULL,
    decision NVARCHAR(50) NOT NULL,
    reason NVARCHAR(MAX) NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
    FOREIGN KEY (reviewer_id) REFERENCES users(id)
);

IF OBJECT_ID('dbo.credentials', 'U') IS NULL
CREATE TABLE credentials (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    vehicle_id VARCHAR(36) NOT NULL,
    type VARCHAR(20) NOT NULL DEFAULT 'QR_CODE' CHECK (type IN ('QR_CODE', 'BARCODE', 'LICENSE_PLATE')),
    secure_token VARCHAR(255) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED', 'EXPIRED')),
    issued_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    expired_at DATETIME2 NULL,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

IF OBJECT_ID('dbo.smart_passes', 'U') IS NULL
CREATE TABLE smart_passes (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    vehicle_id VARCHAR(36) NOT NULL,
    credential_id VARCHAR(36) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED', 'EXPIRED')),
    auto_pay BIT NOT NULL DEFAULT 1,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
    FOREIGN KEY (credential_id) REFERENCES credentials(id)
);

IF OBJECT_ID('dbo.parking_lots', 'U') IS NULL
CREATE TABLE parking_lots (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    name NVARCHAR(100) NOT NULL,
    address NVARCHAR(255) NOT NULL,
    opening_hours VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'MAINTENANCE'))
);
IF OBJECT_ID('dbo.parking_areas', 'U') IS NULL
CREATE TABLE parking_areas (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    parking_lot_id VARCHAR(36) NOT NULL,
    name NVARCHAR(50) NOT NULL,
    capacity INT NOT NULL,
    vehicle_type VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('CAR', 'MOTORBIKE', 'BICYCLE')),
    layout_columns INT NOT NULL CONSTRAINT DF_parking_areas_layout_columns DEFAULT 12,
    layout_rows INT NOT NULL CONSTRAINT DF_parking_areas_layout_rows DEFAULT 8,
    FOREIGN KEY (parking_lot_id) REFERENCES parking_lots(id) ON DELETE CASCADE
);

IF COL_LENGTH('dbo.parking_areas', 'layout_columns') IS NULL
    ALTER TABLE dbo.parking_areas ADD layout_columns INT NOT NULL
        CONSTRAINT DF_parking_areas_layout_columns DEFAULT 12;

IF COL_LENGTH('dbo.parking_areas', 'layout_rows') IS NULL
    ALTER TABLE dbo.parking_areas ADD layout_rows INT NOT NULL
        CONSTRAINT DF_parking_areas_layout_rows DEFAULT 8;

IF OBJECT_ID('dbo.parking_slots', 'U') IS NULL
CREATE TABLE parking_slots (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    parking_area_id VARCHAR(36) NOT NULL,
    code VARCHAR(20) NOT NULL,
    layout_x INT NULL,
    layout_y INT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'RESERVED', 'MAINTENANCE', 'DISABLED')),
    CONSTRAINT UQ_Area_SlotCode UNIQUE (parking_area_id, code),
    FOREIGN KEY (parking_area_id) REFERENCES parking_areas(id) ON DELETE CASCADE
);

IF COL_LENGTH('dbo.parking_slots', 'layout_x') IS NULL
    ALTER TABLE dbo.parking_slots ADD layout_x INT NULL;

IF COL_LENGTH('dbo.parking_slots', 'layout_y') IS NULL
    ALTER TABLE dbo.parking_slots ADD layout_y INT NULL;

IF OBJECT_ID('dbo.pricing_rules', 'U') IS NULL
CREATE TABLE pricing_rules (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    parking_lot_id VARCHAR(36) NOT NULL,
    vehicle_type VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('CAR', 'MOTORBIKE', 'BICYCLE')),
    first_hour_fee DECIMAL(10,2) NOT NULL,
    next_hour_fee DECIMAL(10,2) NOT NULL,
    max_daily_fee DECIMAL(10,2) NOT NULL,
    daily_booking_fee DECIMAL(10,2) NULL,
    FOREIGN KEY (parking_lot_id) REFERENCES parking_lots(id) ON DELETE CASCADE
);

IF COL_LENGTH('dbo.pricing_rules', 'daily_booking_fee') IS NULL
    ALTER TABLE dbo.pricing_rules ADD daily_booking_fee DECIMAL(10,2) NULL;

IF OBJECT_ID('dbo.bookings', 'U') IS NULL
CREATE TABLE bookings (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(36) NOT NULL,
    vehicle_id VARCHAR(36) NOT NULL,
    slot_id VARCHAR(36) NOT NULL,
    start_time DATETIME2 NOT NULL,
    end_time DATETIME2 NOT NULL,
    estimated_fee DECIMAL(10,2) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_SHOW')),
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (slot_id) REFERENCES parking_slots(id)
);

IF COL_LENGTH('dbo.bookings', 'estimated_fee') IS NULL
    ALTER TABLE dbo.bookings ADD estimated_fee DECIMAL(10,2) NULL;

IF OBJECT_ID('dbo.subscription_plans', 'U') IS NULL
CREATE TABLE subscription_plans (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    name NVARCHAR(100) NOT NULL,
    duration VARCHAR(20) NOT NULL CHECK (duration IN ('WEEKLY', 'MONTHLY', 'HALF_YEAR', 'YEARLY')),
    price DECIMAL(10,2) NOT NULL,
    vehicle_type VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('CAR', 'MOTORBIKE', 'BICYCLE')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
);

IF OBJECT_ID('dbo.service_subscriptions', 'U') IS NULL
CREATE TABLE service_subscriptions (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(36) NOT NULL,
    vehicle_id VARCHAR(36) NOT NULL,
    plan_id VARCHAR(36) NOT NULL,
    start_date DATETIME2 NOT NULL,
    end_date DATETIME2 NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED', 'EXPIRED')),
    auto_renew BIT NOT NULL DEFAULT 0,
    slot_id VARCHAR(36) NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (plan_id) REFERENCES subscription_plans(id),
    FOREIGN KEY (slot_id) REFERENCES parking_slots(id)
);

IF COL_LENGTH('dbo.service_subscriptions', 'slot_id') IS NULL
    ALTER TABLE dbo.service_subscriptions ADD slot_id VARCHAR(36) NULL;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_service_subscriptions_parking_slots')
    ALTER TABLE dbo.service_subscriptions
    ADD CONSTRAINT FK_service_subscriptions_parking_slots
    FOREIGN KEY (slot_id) REFERENCES parking_slots(id);

IF COL_LENGTH('dbo.service_subscriptions', 'auto_renew') IS NULL
BEGIN
    ALTER TABLE dbo.service_subscriptions
    ADD auto_renew BIT NOT NULL
        CONSTRAINT DF_service_subscriptions_auto_renew DEFAULT 0;
END;

IF OBJECT_ID('dbo.parking_sessions', 'U') IS NULL
CREATE TABLE parking_sessions (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    parking_lot_id VARCHAR(36) NOT NULL,
    slot_id VARCHAR(36) NULL,
    vehicle_id VARCHAR(36) NULL,
    guest_plate VARCHAR(20) NULL,
    entry_time DATETIME2 NOT NULL DEFAULT GETDATE(),
    exit_time DATETIME2 NULL,
    total_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    access_method VARCHAR(20) NOT NULL DEFAULT 'LICENSE_PLATE' CHECK (access_method IN ('LICENSE_PLATE', 'QR_CODE', 'BARCODE', 'MANUAL_ENTRY')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
    booking_id VARCHAR(36) NULL,
    subscription_id VARCHAR(36) NULL,
    FOREIGN KEY (parking_lot_id) REFERENCES parking_lots(id),
    FOREIGN KEY (slot_id) REFERENCES parking_slots(id),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (booking_id) REFERENCES bookings(id),
    FOREIGN KEY (subscription_id) REFERENCES service_subscriptions(id)
);

IF COL_LENGTH('dbo.parking_sessions', 'booking_id') IS NULL
    ALTER TABLE dbo.parking_sessions ADD booking_id VARCHAR(36) NULL;
IF COL_LENGTH('dbo.parking_sessions', 'subscription_id') IS NULL
    ALTER TABLE dbo.parking_sessions ADD subscription_id VARCHAR(36) NULL;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_parking_sessions_bookings')
    ALTER TABLE dbo.parking_sessions
    ADD CONSTRAINT FK_parking_sessions_bookings
    FOREIGN KEY (booking_id) REFERENCES bookings(id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_parking_sessions_subscriptions')
    ALTER TABLE dbo.parking_sessions
    ADD CONSTRAINT FK_parking_sessions_subscriptions
    FOREIGN KEY (subscription_id) REFERENCES service_subscriptions(id);
IF OBJECT_ID('dbo.access_logs', 'U') IS NULL
CREATE TABLE access_logs (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(36) NULL,
    plate_number VARCHAR(20) NOT NULL,
    direction VARCHAR(20) NOT NULL CHECK (direction IN ('CHECK_IN', 'CHECK_OUT')),
    method VARCHAR(20) NOT NULL CHECK (method IN ('LICENSE_PLATE', 'QR_CODE', 'BARCODE', 'MANUAL_ENTRY')),
    result VARCHAR(10) NOT NULL CHECK (result IN ('ALLOW', 'DENY')),
    reason NVARCHAR(255) NULL,
    timestamp DATETIME2 NOT NULL DEFAULT GETDATE(),
    FOREIGN KEY (user_id) REFERENCES users(id)
);
IF OBJECT_ID('dbo.payments', 'U') IS NULL
CREATE TABLE payments (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(36) NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('GUEST_PARKING', 'SMART_PASS', 'BOOKING', 'SUBSCRIPTION')),
    amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'PAID', 'FAILED', 'REFUNDED', 'CANCELLED')),
    method VARCHAR(50) NOT NULL,
    booking_id VARCHAR(36) NULL UNIQUE,
    subscription_id VARCHAR(36) NULL,
    session_id VARCHAR(36) NULL UNIQUE,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (booking_id) REFERENCES bookings(id),
    FOREIGN KEY (subscription_id) REFERENCES service_subscriptions(id),
    FOREIGN KEY (session_id) REFERENCES parking_sessions(id)
);
IF OBJECT_ID('dbo.invoices', 'U') IS NULL
CREATE TABLE invoices (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    invoice_number VARCHAR(50) NOT NULL UNIQUE,
    user_id VARCHAR(36) NULL,
    payment_id VARCHAR(36) NOT NULL UNIQUE,
    amount DECIMAL(10,2) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (payment_id) REFERENCES payments(id)
);
IF OBJECT_ID('dbo.incident_requests', 'U') IS NULL
CREATE TABLE incident_requests (
    id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
    user_id VARCHAR(36) NOT NULL,                           
    vehicle_id VARCHAR(36) NULL,                             
    credential_id VARCHAR(36) NULL,                          
    type VARCHAR(50) NOT NULL CHECK (type IN ('LOST_QR', 'LOST_BARCODE', 'GATE_ERROR', 'PAYMENT_ERROR', 'OTHER')),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'RESOLVED', 'REJECTED')),
    note NVARCHAR(MAX) NOT NULL,                             
    resolved_by VARCHAR(36) NULL,                            
    resolution_note NVARCHAR(MAX) NULL,                      
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (credential_id) REFERENCES credentials(id),
    FOREIGN KEY (resolved_by) REFERENCES users(id)
);

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Bookings_Slot_Time')
    CREATE INDEX IX_Bookings_Slot_Time ON bookings(slot_id, start_time, end_time, status);

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_AccessLogs_Plate_Time')
    CREATE INDEX IX_AccessLogs_Plate_Time ON access_logs(plate_number, timestamp);

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ParkingSessions_Active')
    CREATE INDEX IX_ParkingSessions_Active ON parking_sessions(status, vehicle_id, guest_plate);
GO

USE SmartParkingDB;
GO

-- 1. Tạo bảng refresh_tokens nếu chưa tồn tại
IF OBJECT_ID('dbo.refresh_tokens', 'U') IS NULL
BEGIN
    CREATE TABLE refresh_tokens
    (
        id VARCHAR(36) PRIMARY KEY DEFAULT CONVERT(VARCHAR(36), NEWID()),
        user_id VARCHAR(36) NOT NULL,
        token VARCHAR(500) NOT NULL UNIQUE,
        expires_at DATETIME2 NOT NULL,
        created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
        revoked BIT NOT NULL DEFAULT 0,

        CONSTRAINT FK_refresh_tokens_users
            FOREIGN KEY (user_id)
            REFERENCES users(id)
            ON DELETE CASCADE
    );
END
GO

-- 2. Index hỗ trợ tìm hoặc thu hồi token theo user_id
IF NOT EXISTS
(
    SELECT *
    FROM sys.indexes
    WHERE name = 'IX_RefreshTokens_UserId'
)
BEGIN
    CREATE INDEX IX_RefreshTokens_UserId
    ON refresh_tokens(user_id);
END
GO

--13-10-2026
ALTER TABLE vehicles
ALTER COLUMN plate_number VARCHAR(20) NULL;


INSERT INTO users (id, full_name, email, phone, status)
VALUES ('USER001', N'Nguyễn Văn A', 'test@gmail.com', '0912345678', 'ACTIVE');


-- 1. Thêm cột wallet_balance vào bảng users (nếu chưa có)
IF NOT EXISTS (
    SELECT * FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'users' AND COLUMN_NAME = 'wallet_balance'
)
BEGIN
    ALTER TABLE users ADD wallet_balance DECIMAL(18, 2) NOT NULL DEFAULT 0.00;
END;

-- 2. Tạo bảng lịch sử giao dịch ví (wallet_transactions)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'wallet_transactions')
BEGIN
    CREATE TABLE wallet_transactions (
        id VARCHAR(36) PRIMARY KEY DEFAULT NEWID(),
        user_id VARCHAR(36) NOT NULL,
        amount DECIMAL(18, 2) NOT NULL, -- Số tiền (+ cho Nạp, - cho Thanh toán)
        type VARCHAR(20) NOT NULL,      -- 'TOP_UP', 'PAYMENT', 'REFUND'
        description NVARCHAR(255) NULL,
        created_at DATETIME2 DEFAULT GETDATE(),
        FOREIGN KEY (user_id) REFERENCES users(id)
    );
END;

IF NOT EXISTS (
    SELECT * FROM INFORMATION_SCHEMA.COLUMNS 
    WHERE TABLE_NAME = 'payments' AND COLUMN_NAME = 'order_code'
)
BEGIN
    ALTER TABLE payments ADD order_code BIGINT NULL;
END;

-- 1. Xóa ràng buộc UNIQUE cũ (lấy tên constraint từ thông báo lỗi của bạn) (khong tao duoc nhieu xe dap)
ALTER TABLE vehicles DROP CONSTRAINT UQ__vehicles__87EF9F59B4925217;

-- 2. Tạo lại Index độc nhất nhưng chỉ áp dụng khi plate_number KHÁC NULL
CREATE UNIQUE NONCLUSTERED INDEX UQ_vehicles_plate_not_null
ON vehicles (plate_number)
WHERE plate_number IS NOT NULL;

--13-12-2026
DECLARE @ConstraintName nvarchar(200);
SELECT @ConstraintName = Name FROM sys.check_constraints 
WHERE parent_object_id = OBJECT_ID('payments') AND definition LIKE '%type%';
IF @ConstraintName IS NOT NULL EXEC('ALTER TABLE payments DROP CONSTRAINT ' + @ConstraintName);

ALTER TABLE payments ADD CONSTRAINT CK_payments_type 
CHECK (type IN ('GUEST_PARKING', 'SMART_PASS', 'BOOKING', 'SUBSCRIPTION', 'WALLET_TOPUP'));


USE SmartParkingDB;
GO

-- 1. Gỡ ràng buộc UNIQUE mặc định trên 3 cột nullable của bảng payments
DECLARE @sql NVARCHAR(MAX) = N'';
SELECT @sql += N'ALTER TABLE dbo.payments DROP CONSTRAINT ' + QUOTENAME(tc.CONSTRAINT_NAME) + N';' + CHAR(13)
FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
JOIN INFORMATION_SCHEMA.CONSTRAINT_COLUMN_USAGE ccu 
    ON tc.CONSTRAINT_NAME = ccu.CONSTRAINT_NAME
WHERE tc.TABLE_NAME = 'payments' 
  AND tc.CONSTRAINT_TYPE = 'UNIQUE'
  AND ccu.COLUMN_NAME IN ('booking_id', 'subscription_id', 'session_id');

IF @sql <> N'' EXEC sp_executesql @sql;
GO

-- 2. Tạo Filtered Unique Index (chỉ bắt trùng khi khác NULL)
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'UQ_Payments_BookingId')
    CREATE UNIQUE INDEX UQ_Payments_BookingId ON dbo.payments(booking_id) WHERE booking_id IS NOT NULL;

IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Payments_SubscriptionId')
    DROP INDEX UQ_Payments_SubscriptionId ON dbo.payments;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Payments_SubscriptionId')
    CREATE INDEX IX_Payments_SubscriptionId ON dbo.payments(subscription_id) WHERE subscription_id IS NOT NULL;

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'UQ_Payments_SessionId')
    CREATE UNIQUE INDEX UQ_Payments_SessionId ON dbo.payments(session_id) WHERE session_id IS NOT NULL;
GO

-- 3. Cập nhật CHECK constraint của payments.type
DECLARE @ConstraintName NVARCHAR(200);
SELECT @ConstraintName = Name FROM sys.check_constraints 
WHERE parent_object_id = OBJECT_ID('dbo.payments') AND definition LIKE '%type%';
IF @ConstraintName IS NOT NULL EXEC('ALTER TABLE dbo.payments DROP CONSTRAINT ' + @ConstraintName);

ALTER TABLE dbo.payments ADD CONSTRAINT CK_payments_type 
CHECK (type IN ('GUEST_PARKING', 'SMART_PASS', 'BOOKING', 'SUBSCRIPTION', 'WALLET_TOPUP'));
GO

