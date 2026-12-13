const adminService = require('../services/admin.service');

class ReportController {
    async getAllPayments(req, res) {
        try {
            const { type, status, method, from, to, start_date, end_date, search } = req.query;
            const payments = await adminService.getAllPayments({
                type,
                status,
                method,
                from: from || start_date,
                to: to || end_date,
                search,
            });
            return res.status(200).json({ success: true, data: payments });
        } catch (error) {
            return res.status(500).json({ success: false, message: error.message });
        }
    }

    async getPaymentById(req, res) {
        try {
            const payment = await adminService.getPaymentById(req.params.id);
            return res.status(200).json({ success: true, data: payment });
        } catch (error) {
            return res.status(404).json({ success: false, message: error.message });
        }
    }

    async refundPayment(req, res) {
        try {
            const refunded = await adminService.refundPayment(req.params.id);
            return res.status(200).json({
                success: true,
                message: 'Hoàn tiền thành công!',
                data: refunded,
            });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async getRevenueReport(req, res) {
        try {
            const { from, to, start_date, end_date } = req.query;
            const report = await adminService.getRevenueReport({
                from: from || start_date,
                to: to || end_date,
            });
            return res.status(200).json({ success: true, data: report });
        } catch (error) {
            return res.status(500).json({ success: false, message: error.message });
        }
    }

    async getDashboardMetrics(req, res) {
        try {
            const metrics = await adminService.getDashboardMetrics();
            return res.status(200).json({ success: true, data: metrics });
        } catch (error) {
            return res.status(500).json({ success: false, message: error.message });
        }
    }
}

module.exports = new ReportController();