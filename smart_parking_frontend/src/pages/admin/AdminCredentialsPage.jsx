import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    ShieldCheck,
    RefreshCw,
    Search,
    QrCode,
    Barcode,
    CheckCircle,
    XCircle,
    Clock,
    Copy,
    RotateCw,
    X,
    KeyRound,
    Car,
    Filter,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { adminApi } from '../../api/admin.api';

function getCredentialType(type) {
    const types = {
        QR_CODE: 'Mã QR',
        BARCODE: 'Mã vạch',
    };

    return types[type] || type || 'Không xác định';
}

function getCredentialStatus(status) {
    const statuses = {
        ACTIVE: 'Đang hoạt động',
        REVOKED: 'Đã thu hồi',
        EXPIRED: 'Đã hết hạn',
        INACTIVE: 'Ngừng hoạt động',
    };

    return statuses[status] || status || 'Không xác định';
}

function getSmartPassStatus(status) {
    const statuses = {
        ACTIVE: 'Đang hoạt động',
        INACTIVE: 'Ngừng hoạt động',
        EXPIRED: 'Đã hết hạn',
        SUSPENDED: 'Đã khóa',
    };

    return statuses[status] || status || 'Không có SmartPass';
}

function getStatusStyle(status) {
    switch (status) {
        case 'ACTIVE':
            return 'bg-green-50 text-green-700';

        case 'REVOKED':
        case 'INACTIVE':
        case 'SUSPENDED':
            return 'bg-red-50 text-red-700';

        case 'EXPIRED':
            return 'bg-orange-50 text-orange-700';

        default:
            return 'bg-slate-100 text-slate-600';
    }
}

function formatDate(value) {
    if (!value) return 'Không thời hạn';
    const clean = String(value).replace('Z', '');
    const date = new Date(clean);

    if (Number.isNaN(date.getTime())) return '—';

    return date.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}



export default function AdminCredentialsPage() {
    const [credentials, setCredentials] = useState([]);
    const [loading, setLoading] = useState(false);

    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    const [selectedCredential, setSelectedCredential] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [reissuing, setReissuing] = useState(false);

    const [newCredential, setNewCredential] = useState(null);

    const fetchCredentials = useCallback(async () => {
        try {
            setLoading(true);

            const response = await adminApi.getCredentials();
            const data = response?.data?.data;

            setCredentials(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Lỗi lấy danh sách xác thực:', error);

            setCredentials([]);

            toast.error(
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                'Không thể tải danh sách xác thực'
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchCredentials();
    }, [fetchCredentials]);

    // Lọc dữ liệu trên frontend
    const filteredCredentials = useMemo(() => {
        return credentials.filter((item) => {
            const plate = String(item.plate_number || '').toUpperCase();
            const keyword = search.trim().toUpperCase();

            const matchSearch = !keyword || plate.includes(keyword);

            const matchType =
                !typeFilter || item.credential_type === typeFilter;

            const matchStatus =
                !statusFilter || item.status === statusFilter;

            return matchSearch && matchType && matchStatus;
        });
    }, [credentials, search, typeFilter, statusFilter]);

    // Thống kê trên toàn bộ dữ liệu đã tải
    const totalCredentials = credentials.length;

    const activeCredentials = credentials.filter(
        (item) => item.status === 'ACTIVE'
    ).length;

    const revokedCredentials = credentials.filter(
        (item) => item.status === 'REVOKED'
    ).length;

    const handleOpenReissue = (item) => {
        setSelectedCredential(item);
        setConfirmOpen(true);
    };

    const handleReissue = async () => {
        if (!selectedCredential?.vehicle_id) {
            toast.error('Không tìm thấy ID phương tiện');
            return;
        }

        try {
            setReissuing(true);

            const response = await adminApi.reissueCredential(
                selectedCredential.vehicle_id
            );

            const result = response?.data?.data;

            if (!result) {
                throw new Error('Không nhận được thông tin mã xác thực mới');
            }

            setNewCredential({
                ...result,
                plate_number: selectedCredential.plate_number,
            });

            setConfirmOpen(false);
            setSelectedCredential(null);

            toast.success('Cấp lại mã QR thành công');

            await fetchCredentials();
        } catch (error) {
            console.error('Lỗi cấp lại mã QR:', error);

            toast.error(
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                error.message ||
                'Không thể cấp lại mã QR'
            );
        } finally {
            setReissuing(false);
        }
    };

    const handleCopyToken = async () => {
        if (!newCredential?.secure_token) return;

        try {
            await navigator.clipboard.writeText(
                newCredential.secure_token
            );

            toast.success('Đã sao chép secure token');
        } catch {
            toast.error('Không thể sao chép token');
        }
    };

    const handleCloseResult = () => {
        setNewCredential(null);
    };

    return (
        <div className="space-y-6">

            {/* HEADER */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="h-6 w-6 text-blue-600" />

                        <h1 className="text-2xl font-bold text-slate-800">
                            Quản lý xác thực
                        </h1>
                    </div>

                    <p className="mt-1 text-sm text-slate-500">
                        Quản lý mã QR/Barcode và thông tin xác thực phương tiện.
                    </p>
                </div>

                <button
                    onClick={fetchCredentials}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
                >
                    <RefreshCw
                        size={16}
                        className={loading ? 'animate-spin' : ''}
                    />
                    Làm mới
                </button>
            </div>

            {/* STATISTICS */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-slate-500">
                                Tổng xác thực
                            </p>
                            <p className="mt-2 text-2xl font-bold text-slate-800">
                                {totalCredentials}
                            </p>
                        </div>

                        <div className="rounded-lg bg-blue-50 p-3">
                            <KeyRound className="h-6 w-6 text-blue-600" />
                        </div>
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-slate-500">
                                Đang hoạt động
                            </p>
                            <p className="mt-2 text-2xl font-bold text-green-600">
                                {activeCredentials}
                            </p>
                        </div>

                        <div className="rounded-lg bg-green-50 p-3">
                            <CheckCircle className="h-6 w-6 text-green-600" />
                        </div>
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-slate-500">
                                Đã thu hồi
                            </p>
                            <p className="mt-2 text-2xl font-bold text-red-600">
                                {revokedCredentials}
                            </p>
                        </div>

                        <div className="rounded-lg bg-red-50 p-3">
                            <XCircle className="h-6 w-6 text-red-600" />
                        </div>
                    </div>
                </div>

            </div>

            {/* FILTER */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

                <div className="mb-4 flex items-center gap-2">
                    <Filter size={18} className="text-slate-500" />

                    <h2 className="font-semibold text-slate-800">
                        Bộ lọc xác thực
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-600">
                            Tìm kiếm biển số
                        </label>

                        <div className="relative">
                            <Search
                                size={17}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />

                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Nhập biển số xe..."
                                className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-600">
                            Loại xác thực
                        </label>

                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="">Tất cả loại</option>
                            <option value="QR_CODE">Mã QR</option>
                            <option value="BARCODE">Mã vạch</option>
                        </select>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-600">
                            Trạng thái
                        </label>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="">Tất cả trạng thái</option>
                            <option value="ACTIVE">Đang hoạt động</option>
                            <option value="REVOKED">Đã thu hồi</option>
                            <option value="EXPIRED">Đã hết hạn</option>
                            <option value="INACTIVE">Ngừng hoạt động</option>
                        </select>
                    </div>

                </div>
            </div>

            {/* TABLE */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

                <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="font-semibold text-slate-800">
                            Danh sách thông tin xác thực
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            Hiển thị {filteredCredentials.length} / {totalCredentials} bản ghi
                        </p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1050px] text-left text-sm">

                        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                            <tr>
                                <th className="px-5 py-4 font-semibold">
                                    Phương tiện
                                </th>

                                <th className="px-5 py-4 font-semibold">
                                    Loại xác thực
                                </th>

                                <th className="px-5 py-4 font-semibold">
                                    Ngày cấp
                                </th>

                                <th className="px-5 py-4 font-semibold">
                                    Ngày hết hạn
                                </th>

                                <th className="px-5 py-4 font-semibold">
                                    Trạng thái mã
                                </th>

                                <th className="px-5 py-4 font-semibold">
                                    SmartPass
                                </th>

                                <th className="px-5 py-4 text-center font-semibold">
                                    Thao tác
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">

                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="px-5 py-14 text-center">
                                        <div className="flex flex-col items-center gap-3 text-slate-500">
                                            <RefreshCw className="h-7 w-7 animate-spin text-blue-500" />
                                            <span>Đang tải dữ liệu...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredCredentials.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="px-5 py-14 text-center">
                                        <div className="flex flex-col items-center gap-2 text-slate-400">
                                            <ShieldCheck size={36} />
                                            <p className="font-medium">
                                                Không có dữ liệu xác thực
                                            </p>
                                            <p className="text-xs">
                                                Thử thay đổi điều kiện tìm kiếm.
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredCredentials.map((item) => {
                                    const isActive = item.status === 'ACTIVE';
                                    const hasActiveSmartPass =
                                        item.smartpass_status === 'ACTIVE';

                                    return (
                                        <tr
                                            key={item.id}
                                            className="transition hover:bg-slate-50"
                                        >
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2">
                                                    <div className="rounded-lg bg-slate-100 p-2">
                                                        <Car size={17} className="text-slate-600" />
                                                    </div>

                                                    <div>
                                                        <p className="font-semibold text-slate-800">
                                                            {item.plate_number || '—'}
                                                        </p>

                                                        <p className="mt-1 text-xs text-slate-500">
                                                            {item.vehicle_type || '—'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2 text-slate-700">
                                                    {item.credential_type === 'BARCODE' ? (
                                                        <Barcode size={18} className="text-slate-500" />
                                                    ) : (
                                                        <QrCode size={18} className="text-slate-500" />
                                                    )}

                                                    {getCredentialType(item.credential_type)}
                                                </div>
                                            </td>

                                            <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                                                {formatDate(item.issued_at)}
                                            </td>

                                            <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                                                {formatDate(item.expired_at)}
                                            </td>

                                            <td className="px-5 py-4">
                                                <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-medium ${getStatusStyle(item.status)}`}>
                                                    {getCredentialStatus(item.status)}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4">
                                                <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-medium ${getStatusStyle(item.smartpass_status)}`}>
                                                    {getSmartPassStatus(item.smartpass_status)}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenReissue(item)}
                                                    disabled={!hasActiveSmartPass}
                                                    title={
                                                        !hasActiveSmartPass
                                                            ? 'Phương tiện không có SmartPass đang hoạt động'
                                                            : 'Cấp lại mã QR'
                                                    }
                                                    className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    <RotateCw size={14} />
                                                    Cấp lại QR
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}

                        </tbody>
                    </table>
                </div>
            </div>

            {/* CONFIRM REISSUE MODAL */}
            {confirmOpen && selectedCredential && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">

                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <RotateCw className="text-blue-600" size={21} />

                                <h3 className="text-lg font-bold text-slate-800">
                                    Xác nhận cấp lại QR
                                </h3>
                            </div>

                            <button
                                onClick={() => setConfirmOpen(false)}
                                disabled={reissuing}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="mt-5 rounded-lg bg-slate-50 p-4">
                            <p className="text-sm text-slate-500">
                                Phương tiện
                            </p>

                            <p className="mt-1 font-semibold text-slate-800">
                                {selectedCredential.plate_number}
                            </p>
                        </div>

                        <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-4">
                            <p className="text-sm leading-6 text-orange-800">
                                Mã QR cũ đang được sử dụng sẽ bị thu hồi.
                                Hệ thống sẽ tạo một mã QR mới và cập nhật
                                vào SmartPass của phương tiện.
                            </p>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                onClick={() => setConfirmOpen(false)}
                                disabled={reissuing}
                                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                            >
                                Hủy
                            </button>

                            <button
                                onClick={handleReissue}
                                disabled={reissuing}
                                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                                <RotateCw
                                    size={16}
                                    className={reissuing ? 'animate-spin' : ''}
                                />

                                {reissuing ? 'Đang xử lý...' : 'Xác nhận cấp lại'}
                            </button>
                        </div>

                    </div>
                </div>
            )}

            {/* NEW CREDENTIAL RESULT */}
            {newCredential && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">

                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <CheckCircle className="text-green-600" size={22} />

                                <h3 className="text-lg font-bold text-slate-800">
                                    Cấp lại QR thành công
                                </h3>
                            </div>

                            <button
                                onClick={handleCloseResult}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="mt-5 space-y-3">
                            <div>
                                <p className="text-xs text-slate-500">
                                    Biển số xe
                                </p>

                                <p className="mt-1 font-semibold text-slate-800">
                                    {newCredential.plate_number || '—'}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">
                                    ID credential mới
                                </p>

                                <p className="mt-1 break-all text-sm text-slate-700">
                                    {newCredential.credential_id || '—'}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">
                                    Secure token mới
                                </p>

                                <div className="mt-2 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                                    <p className="min-w-0 flex-1 break-all font-mono text-xs text-slate-700">
                                        {newCredential.secure_token || '—'}
                                    </p>

                                    <button
                                        onClick={handleCopyToken}
                                        title="Sao chép token"
                                        className="shrink-0 rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                                    >
                                        <Copy size={17} />
                                    </button>
                                </div>
                            </div>

                            <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                                Mã cũ đã bị thu hồi và SmartPass đã được cập nhật
                                sang credential mới.
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end">
                            <button
                                onClick={handleCloseResult}
                                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
                            >
                                Đóng
                            </button>
                        </div>

                    </div>
                </div>
            )}

        </div>
    );
}
