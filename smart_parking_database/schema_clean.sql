-- Fresh-install schema for SmartParkingDB.
-- Run this once on a SQL Server instance. Load demo data separately with seed_mock_data.sql.

IF DB_ID(N'SmartParkingDB') IS NULL
BEGIN
    CREATE DATABASE SmartParkingDB;
END
GO

USE SmartParkingDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    CREATE TABLE dbo.users (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_users_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        full_name NVARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL
            CONSTRAINT DF_users_role DEFAULT ('CUSTOMER'),
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_users_status DEFAULT ('ACTIVE'),
        wallet_balance DECIMAL(18, 2) NOT NULL
            CONSTRAINT DF_users_wallet_balance DEFAULT (0.00),
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_users_created_at DEFAULT (GETDATE()),
        updated_at DATETIME2 NOT NULL
            CONSTRAINT DF_users_updated_at DEFAULT (GETDATE()),
        CONSTRAINT PK_users PRIMARY KEY (id),
        CONSTRAINT UQ_users_email UNIQUE (email),
        CONSTRAINT UQ_users_phone UNIQUE (phone),
        CONSTRAINT CK_users_role CHECK (role IN ('CUSTOMER', 'STAFF', 'ADMIN')),
        CONSTRAINT CK_users_status CHECK (status IN ('ACTIVE', 'BLOCKED', 'DISABLED')),
        CONSTRAINT CK_users_wallet_balance CHECK (wallet_balance >= 0)
    );

    CREATE TABLE dbo.staff_profiles (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_staff_profiles_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NOT NULL,
        employee_id VARCHAR(50) NOT NULL,
        department NVARCHAR(100) NULL,
        CONSTRAINT PK_staff_profiles PRIMARY KEY (id),
        CONSTRAINT UQ_staff_profiles_user_id UNIQUE (user_id),
        CONSTRAINT UQ_staff_profiles_employee_id UNIQUE (employee_id),
        CONSTRAINT FK_staff_profiles_users FOREIGN KEY (user_id)
            REFERENCES dbo.users(id) ON DELETE CASCADE
    );

    CREATE TABLE dbo.vehicles (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_vehicles_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        plate_number VARCHAR(20) NULL,
        type VARCHAR(20) NOT NULL,
        brand NVARCHAR(50) NULL,
        model NVARCHAR(50) NULL,
        color NVARCHAR(30) NULL,
        manufacture_year INT NULL,
        chassis_number VARCHAR(50) NULL,
        engine_number VARCHAR(50) NULL,
        verify_status VARCHAR(20) NOT NULL
            CONSTRAINT DF_vehicles_verify_status DEFAULT ('PENDING'),
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_vehicles_status DEFAULT ('ACTIVE'),
        status_reason NVARCHAR(MAX) NULL,
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_vehicles_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_vehicles PRIMARY KEY (id),
        CONSTRAINT CK_vehicles_type CHECK (type IN ('CAR', 'MOTORBIKE', 'BICYCLE')),
        CONSTRAINT CK_vehicles_verify_status
            CHECK (verify_status IN ('PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'EXPIRED')),
        CONSTRAINT CK_vehicles_status CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED'))
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_vehicles_plate_not_null
        ON dbo.vehicles(plate_number)
        WHERE plate_number IS NOT NULL;

    CREATE TABLE dbo.vehicle_owners (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_vehicle_owners_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NOT NULL,
        vehicle_id VARCHAR(36) NOT NULL,
        driver_role VARCHAR(20) NOT NULL
            CONSTRAINT DF_vehicle_owners_driver_role DEFAULT ('OWNER'),
        CONSTRAINT PK_vehicle_owners PRIMARY KEY (id),
        CONSTRAINT UQ_vehicle_owners_user_vehicle UNIQUE (user_id, vehicle_id),
        CONSTRAINT CK_vehicle_owners_driver_role
            CHECK (driver_role IN ('OWNER', 'AUTHORIZED_DRIVER', 'FAMILY_MEMBER', 'EMPLOYEE', 'OTHER')),
        CONSTRAINT FK_vehicle_owners_users FOREIGN KEY (user_id)
            REFERENCES dbo.users(id) ON DELETE CASCADE,
        CONSTRAINT FK_vehicle_owners_vehicles FOREIGN KEY (vehicle_id)
            REFERENCES dbo.vehicles(id) ON DELETE CASCADE
    );

    CREATE TABLE dbo.registration_documents (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_registration_documents_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        vehicle_id VARCHAR(36) NOT NULL,
        document_type NVARCHAR(50) NOT NULL,
        document_number VARCHAR(50) NOT NULL,
        owner_name NVARCHAR(100) NOT NULL,
        registration_date DATE NULL,
        issuing_authority NVARCHAR(100) NULL,
        file_url VARCHAR(500) NOT NULL,
        CONSTRAINT PK_registration_documents PRIMARY KEY (id),
        CONSTRAINT FK_registration_documents_vehicles FOREIGN KEY (vehicle_id)
            REFERENCES dbo.vehicles(id) ON DELETE CASCADE
    );

    CREATE TABLE dbo.verification_logs (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_verification_logs_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        vehicle_id VARCHAR(36) NOT NULL,
        reviewer_id VARCHAR(36) NOT NULL,
        status VARCHAR(20) NOT NULL,
        decision NVARCHAR(50) NOT NULL,
        reason NVARCHAR(MAX) NULL,
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_verification_logs_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_verification_logs PRIMARY KEY (id),
        CONSTRAINT FK_verification_logs_vehicles FOREIGN KEY (vehicle_id)
            REFERENCES dbo.vehicles(id) ON DELETE CASCADE,
        CONSTRAINT FK_verification_logs_reviewers FOREIGN KEY (reviewer_id)
            REFERENCES dbo.users(id)
    );

    CREATE TABLE dbo.credentials (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_credentials_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        vehicle_id VARCHAR(36) NOT NULL,
        type VARCHAR(20) NOT NULL
            CONSTRAINT DF_credentials_type DEFAULT ('QR_CODE'),
        secure_token VARCHAR(255) NOT NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_credentials_status DEFAULT ('ACTIVE'),
        issued_at DATETIME2 NOT NULL
            CONSTRAINT DF_credentials_issued_at DEFAULT (GETDATE()),
        expired_at DATETIME2 NULL,
        CONSTRAINT PK_credentials PRIMARY KEY (id),
        CONSTRAINT UQ_credentials_secure_token UNIQUE (secure_token),
        CONSTRAINT CK_credentials_type CHECK (type IN ('QR_CODE', 'BARCODE', 'LICENSE_PLATE')),
        CONSTRAINT CK_credentials_status CHECK (status IN ('ACTIVE', 'REVOKED', 'EXPIRED')),
        CONSTRAINT FK_credentials_vehicles FOREIGN KEY (vehicle_id)
            REFERENCES dbo.vehicles(id) ON DELETE CASCADE
    );

    CREATE TABLE dbo.smart_passes (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_smart_passes_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        vehicle_id VARCHAR(36) NOT NULL,
        credential_id VARCHAR(36) NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_smart_passes_status DEFAULT ('PENDING'),
        auto_pay BIT NOT NULL
            CONSTRAINT DF_smart_passes_auto_pay DEFAULT (1),
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_smart_passes_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_smart_passes PRIMARY KEY (id),
        CONSTRAINT CK_smart_passes_status
            CHECK (status IN ('PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED', 'EXPIRED')),
        CONSTRAINT FK_smart_passes_vehicles FOREIGN KEY (vehicle_id)
            REFERENCES dbo.vehicles(id) ON DELETE CASCADE,
        CONSTRAINT FK_smart_passes_credentials FOREIGN KEY (credential_id)
            REFERENCES dbo.credentials(id)
    );

    CREATE TABLE dbo.parking_lots (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_parking_lots_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        name NVARCHAR(100) NOT NULL,
        address NVARCHAR(255) NOT NULL,
        opening_hours VARCHAR(50) NOT NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_parking_lots_status DEFAULT ('ACTIVE'),
        CONSTRAINT PK_parking_lots PRIMARY KEY (id),
        CONSTRAINT CK_parking_lots_status CHECK (status IN ('ACTIVE', 'INACTIVE', 'MAINTENANCE'))
    );

    CREATE TABLE dbo.parking_areas (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_parking_areas_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        parking_lot_id VARCHAR(36) NOT NULL,
        name NVARCHAR(50) NOT NULL,
        capacity INT NOT NULL,
        vehicle_type VARCHAR(20) NOT NULL,
        layout_columns INT NOT NULL
            CONSTRAINT DF_parking_areas_layout_columns DEFAULT (12),
        layout_rows INT NOT NULL
            CONSTRAINT DF_parking_areas_layout_rows DEFAULT (8),
        CONSTRAINT PK_parking_areas PRIMARY KEY (id),
        CONSTRAINT CK_parking_areas_capacity CHECK (capacity >= 0),
        CONSTRAINT CK_parking_areas_vehicle_type
            CHECK (vehicle_type IN ('CAR', 'MOTORBIKE', 'BICYCLE')),
        CONSTRAINT CK_parking_areas_layout
            CHECK (layout_columns > 0 AND layout_rows > 0),
        CONSTRAINT FK_parking_areas_lots FOREIGN KEY (parking_lot_id)
            REFERENCES dbo.parking_lots(id) ON DELETE CASCADE
    );

    CREATE TABLE dbo.parking_slots (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_parking_slots_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        parking_area_id VARCHAR(36) NOT NULL,
        code VARCHAR(20) NOT NULL,
        layout_x INT NULL,
        layout_y INT NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_parking_slots_status DEFAULT ('AVAILABLE'),
        CONSTRAINT PK_parking_slots PRIMARY KEY (id),
        CONSTRAINT UQ_parking_slots_area_code UNIQUE (parking_area_id, code),
        CONSTRAINT CK_parking_slots_status
            CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'RESERVED', 'MAINTENANCE', 'DISABLED')),
        CONSTRAINT CK_parking_slots_layout_x CHECK (layout_x IS NULL OR layout_x >= 0),
        CONSTRAINT CK_parking_slots_layout_y CHECK (layout_y IS NULL OR layout_y >= 0),
        CONSTRAINT FK_parking_slots_areas FOREIGN KEY (parking_area_id)
            REFERENCES dbo.parking_areas(id) ON DELETE CASCADE
    );

    CREATE TABLE dbo.pricing_rules (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_pricing_rules_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        parking_lot_id VARCHAR(36) NOT NULL,
        vehicle_type VARCHAR(20) NOT NULL,
        first_hour_fee DECIMAL(10, 2) NOT NULL,
        next_hour_fee DECIMAL(10, 2) NOT NULL,
        max_daily_fee DECIMAL(10, 2) NOT NULL,
        daily_booking_fee DECIMAL(10, 2) NULL,
        CONSTRAINT PK_pricing_rules PRIMARY KEY (id),
        CONSTRAINT UQ_pricing_rules_lot_vehicle UNIQUE (parking_lot_id, vehicle_type),
        CONSTRAINT CK_pricing_rules_vehicle_type
            CHECK (vehicle_type IN ('CAR', 'MOTORBIKE', 'BICYCLE')),
        CONSTRAINT CK_pricing_rules_fees CHECK (
            first_hour_fee >= 0 AND next_hour_fee >= 0 AND max_daily_fee >= 0
            AND (daily_booking_fee IS NULL OR daily_booking_fee >= 0)
        ),
        CONSTRAINT FK_pricing_rules_lots FOREIGN KEY (parking_lot_id)
            REFERENCES dbo.parking_lots(id) ON DELETE CASCADE
    );

    CREATE TABLE dbo.bookings (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_bookings_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NOT NULL,
        vehicle_id VARCHAR(36) NOT NULL,
        slot_id VARCHAR(36) NOT NULL,
        start_time DATETIME2 NOT NULL,
        end_time DATETIME2 NOT NULL,
        estimated_fee DECIMAL(10, 2) NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_bookings_status DEFAULT ('PENDING'),
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_bookings_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_bookings PRIMARY KEY (id),
        CONSTRAINT CK_bookings_status
            CHECK (status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_SHOW')),
        CONSTRAINT CK_bookings_time CHECK (end_time > start_time),
        CONSTRAINT FK_bookings_users FOREIGN KEY (user_id) REFERENCES dbo.users(id),
        CONSTRAINT FK_bookings_vehicles FOREIGN KEY (vehicle_id) REFERENCES dbo.vehicles(id),
        CONSTRAINT FK_bookings_slots FOREIGN KEY (slot_id) REFERENCES dbo.parking_slots(id)
    );

    CREATE TABLE dbo.subscription_plans (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_subscription_plans_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        name NVARCHAR(100) NOT NULL,
        duration VARCHAR(20) NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        vehicle_type VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_subscription_plans_status DEFAULT ('ACTIVE'),
        CONSTRAINT PK_subscription_plans PRIMARY KEY (id),
        CONSTRAINT CK_subscription_plans_duration
            CHECK (duration IN ('WEEKLY', 'MONTHLY', 'HALF_YEAR', 'YEARLY')),
        CONSTRAINT CK_subscription_plans_vehicle_type
            CHECK (vehicle_type IN ('CAR', 'MOTORBIKE', 'BICYCLE')),
        CONSTRAINT CK_subscription_plans_price CHECK (price >= 0)
    );

    CREATE TABLE dbo.service_subscriptions (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_service_subscriptions_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NOT NULL,
        vehicle_id VARCHAR(36) NOT NULL,
        plan_id VARCHAR(36) NOT NULL,
        start_date DATETIME2 NOT NULL,
        end_date DATETIME2 NOT NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_service_subscriptions_status DEFAULT ('PENDING'),
        auto_renew BIT NOT NULL
            CONSTRAINT DF_service_subscriptions_auto_renew DEFAULT (0),
        slot_id VARCHAR(36) NULL,
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_service_subscriptions_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_service_subscriptions PRIMARY KEY (id),
        CONSTRAINT CK_service_subscriptions_status
            CHECK (status IN ('PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED', 'EXPIRED')),
        CONSTRAINT CK_service_subscriptions_time CHECK (end_date > start_date),
        CONSTRAINT FK_service_subscriptions_users FOREIGN KEY (user_id) REFERENCES dbo.users(id),
        CONSTRAINT FK_service_subscriptions_vehicles FOREIGN KEY (vehicle_id) REFERENCES dbo.vehicles(id),
        CONSTRAINT FK_service_subscriptions_plans FOREIGN KEY (plan_id) REFERENCES dbo.subscription_plans(id),
        CONSTRAINT FK_service_subscriptions_slots FOREIGN KEY (slot_id) REFERENCES dbo.parking_slots(id)
    );

    CREATE TABLE dbo.parking_sessions (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_parking_sessions_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        parking_lot_id VARCHAR(36) NOT NULL,
        slot_id VARCHAR(36) NULL,
        vehicle_id VARCHAR(36) NULL,
        guest_plate VARCHAR(20) NULL,
        entry_time DATETIME2 NOT NULL
            CONSTRAINT DF_parking_sessions_entry_time DEFAULT (GETDATE()),
        exit_time DATETIME2 NULL,
        total_fee DECIMAL(10, 2) NOT NULL
            CONSTRAINT DF_parking_sessions_total_fee DEFAULT (0.00),
        access_method VARCHAR(20) NOT NULL
            CONSTRAINT DF_parking_sessions_access_method DEFAULT ('LICENSE_PLATE'),
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_parking_sessions_status DEFAULT ('ACTIVE'),
        booking_id VARCHAR(36) NULL,
        subscription_id VARCHAR(36) NULL,
        CONSTRAINT PK_parking_sessions PRIMARY KEY (id),
        CONSTRAINT CK_parking_sessions_access_method
            CHECK (access_method IN ('LICENSE_PLATE', 'QR_CODE', 'BARCODE', 'MANUAL_ENTRY')),
        CONSTRAINT CK_parking_sessions_status CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
        CONSTRAINT FK_parking_sessions_lots FOREIGN KEY (parking_lot_id) REFERENCES dbo.parking_lots(id),
        CONSTRAINT FK_parking_sessions_slots FOREIGN KEY (slot_id) REFERENCES dbo.parking_slots(id),
        CONSTRAINT FK_parking_sessions_vehicles FOREIGN KEY (vehicle_id) REFERENCES dbo.vehicles(id),
        CONSTRAINT FK_parking_sessions_bookings FOREIGN KEY (booking_id) REFERENCES dbo.bookings(id),
        CONSTRAINT FK_parking_sessions_subscriptions FOREIGN KEY (subscription_id)
            REFERENCES dbo.service_subscriptions(id)
    );

    CREATE TABLE dbo.access_logs (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_access_logs_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NULL,
        plate_number VARCHAR(20) NOT NULL,
        direction VARCHAR(20) NOT NULL,
        method VARCHAR(20) NOT NULL,
        result VARCHAR(10) NOT NULL,
        reason NVARCHAR(255) NULL,
        timestamp DATETIME2 NOT NULL
            CONSTRAINT DF_access_logs_timestamp DEFAULT (GETDATE()),
        CONSTRAINT PK_access_logs PRIMARY KEY (id),
        CONSTRAINT CK_access_logs_direction CHECK (direction IN ('CHECK_IN', 'CHECK_OUT')),
        CONSTRAINT CK_access_logs_method
            CHECK (method IN ('LICENSE_PLATE', 'QR_CODE', 'BARCODE', 'MANUAL_ENTRY')),
        CONSTRAINT CK_access_logs_result CHECK (result IN ('ALLOW', 'DENY')),
        CONSTRAINT FK_access_logs_users FOREIGN KEY (user_id) REFERENCES dbo.users(id)
    );

    CREATE TABLE dbo.payments (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_payments_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NULL,
        type VARCHAR(20) NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_payments_status DEFAULT ('PENDING'),
        method VARCHAR(50) NOT NULL,
        booking_id VARCHAR(36) NULL,
        subscription_id VARCHAR(36) NULL,
        session_id VARCHAR(36) NULL,
        order_code BIGINT NULL,
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_payments_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_payments PRIMARY KEY (id),
        CONSTRAINT CK_payments_type
            CHECK (type IN ('GUEST_PARKING', 'SMART_PASS', 'BOOKING', 'SUBSCRIPTION', 'WALLET_TOPUP')),
        CONSTRAINT CK_payments_status
            CHECK (status IN ('PENDING', 'PROCESSING', 'PAID', 'FAILED', 'REFUNDED', 'CANCELLED')),
        CONSTRAINT CK_payments_amount CHECK (amount >= 0),
        CONSTRAINT FK_payments_users FOREIGN KEY (user_id) REFERENCES dbo.users(id),
        CONSTRAINT FK_payments_bookings FOREIGN KEY (booking_id) REFERENCES dbo.bookings(id),
        CONSTRAINT FK_payments_subscriptions FOREIGN KEY (subscription_id)
            REFERENCES dbo.service_subscriptions(id),
        CONSTRAINT FK_payments_sessions FOREIGN KEY (session_id) REFERENCES dbo.parking_sessions(id)
    );

    CREATE UNIQUE NONCLUSTERED INDEX UQ_payments_booking_id
        ON dbo.payments(booking_id)
        WHERE booking_id IS NOT NULL;

    CREATE UNIQUE NONCLUSTERED INDEX UQ_payments_session_id
        ON dbo.payments(session_id)
        WHERE session_id IS NOT NULL;

    CREATE TABLE dbo.invoices (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_invoices_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        invoice_number VARCHAR(50) NOT NULL,
        user_id VARCHAR(36) NULL,
        payment_id VARCHAR(36) NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_invoices_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_invoices PRIMARY KEY (id),
        CONSTRAINT UQ_invoices_invoice_number UNIQUE (invoice_number),
        CONSTRAINT UQ_invoices_payment_id UNIQUE (payment_id),
        CONSTRAINT CK_invoices_amount CHECK (amount >= 0),
        CONSTRAINT FK_invoices_users FOREIGN KEY (user_id) REFERENCES dbo.users(id),
        CONSTRAINT FK_invoices_payments FOREIGN KEY (payment_id) REFERENCES dbo.payments(id)
    );

    CREATE TABLE dbo.incident_requests (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_incident_requests_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NOT NULL,
        vehicle_id VARCHAR(36) NULL,
        credential_id VARCHAR(36) NULL,
        type VARCHAR(50) NOT NULL,
        status VARCHAR(20) NOT NULL
            CONSTRAINT DF_incident_requests_status DEFAULT ('PENDING'),
        note NVARCHAR(MAX) NOT NULL,
        resolved_by VARCHAR(36) NULL,
        resolution_note NVARCHAR(MAX) NULL,
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_incident_requests_created_at DEFAULT (GETDATE()),
        updated_at DATETIME2 NOT NULL
            CONSTRAINT DF_incident_requests_updated_at DEFAULT (GETDATE()),
        CONSTRAINT PK_incident_requests PRIMARY KEY (id),
        CONSTRAINT CK_incident_requests_type
            CHECK (type IN ('LOST_QR', 'LOST_BARCODE', 'GATE_ERROR', 'PAYMENT_ERROR', 'OTHER')),
        CONSTRAINT CK_incident_requests_status
            CHECK (status IN ('PENDING', 'IN_PROGRESS', 'RESOLVED', 'REJECTED')),
        CONSTRAINT FK_incident_requests_users FOREIGN KEY (user_id) REFERENCES dbo.users(id),
        CONSTRAINT FK_incident_requests_vehicles FOREIGN KEY (vehicle_id) REFERENCES dbo.vehicles(id),
        CONSTRAINT FK_incident_requests_credentials FOREIGN KEY (credential_id) REFERENCES dbo.credentials(id),
        CONSTRAINT FK_incident_requests_resolvers FOREIGN KEY (resolved_by) REFERENCES dbo.users(id)
    );

    CREATE TABLE dbo.refresh_tokens (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_refresh_tokens_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NOT NULL,
        token VARCHAR(500) NOT NULL,
        expires_at DATETIME2 NOT NULL,
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_refresh_tokens_created_at DEFAULT (GETDATE()),
        revoked BIT NOT NULL
            CONSTRAINT DF_refresh_tokens_revoked DEFAULT (0),
        CONSTRAINT PK_refresh_tokens PRIMARY KEY (id),
        CONSTRAINT UQ_refresh_tokens_token UNIQUE (token),
        CONSTRAINT FK_refresh_tokens_users FOREIGN KEY (user_id)
            REFERENCES dbo.users(id) ON DELETE CASCADE
    );

    CREATE TABLE dbo.wallet_transactions (
        id VARCHAR(36) NOT NULL
            CONSTRAINT DF_wallet_transactions_id DEFAULT (CONVERT(VARCHAR(36), NEWID())),
        user_id VARCHAR(36) NOT NULL,
        amount DECIMAL(18, 2) NOT NULL,
        type VARCHAR(20) NOT NULL,
        description NVARCHAR(255) NULL,
        created_at DATETIME2 NOT NULL
            CONSTRAINT DF_wallet_transactions_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_wallet_transactions PRIMARY KEY (id),
        CONSTRAINT CK_wallet_transactions_type CHECK (type IN ('TOP_UP', 'PAYMENT', 'REFUND')),
        CONSTRAINT FK_wallet_transactions_users FOREIGN KEY (user_id) REFERENCES dbo.users(id)
    );

    CREATE INDEX IX_bookings_slot_time_status
        ON dbo.bookings(slot_id, start_time, end_time, status);
    CREATE INDEX IX_bookings_user_created_at
        ON dbo.bookings(user_id, created_at DESC);
    CREATE INDEX IX_service_subscriptions_slot_dates
        ON dbo.service_subscriptions(slot_id, start_date, end_date, status)
        WHERE slot_id IS NOT NULL;
    CREATE INDEX IX_access_logs_plate_timestamp
        ON dbo.access_logs(plate_number, timestamp);
    CREATE INDEX IX_parking_sessions_active_vehicle
        ON dbo.parking_sessions(status, vehicle_id, guest_plate);
    CREATE INDEX IX_payments_order_code_user
        ON dbo.payments(order_code, user_id)
        WHERE order_code IS NOT NULL;
    CREATE INDEX IX_wallet_transactions_user_created_at
        ON dbo.wallet_transactions(user_id, created_at DESC);
    CREATE INDEX IX_refresh_tokens_user_id
        ON dbo.refresh_tokens(user_id);

    COMMIT TRANSACTION;
    PRINT 'SmartParkingDB schema created successfully.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
