const subscriptionRepository = require('../repositories/subcription.repository');
const { addSubscriptionDuration } = require('../utils/subscription-date');
const paymentService = require('./payment.service');

class SubscriptionService{
    async getAllPlans(){
        return await subscriptionRepository.getAllPlans();
    }

    async subscribePlan(userId, { vehicleId, planId, slotId, autoRenew, paymentMethod }){
        if(!vehicleId||!planId||!slotId){
            throw new Error('Vui lòng chọn xe, gói thuê bao và ô đỗ cố định');
        }
        const plan = await subscriptionRepository.findPlanById(planId)
        if(!plan){
            throw new Error("Gói thuê bao không tồn tại hoặc đã ngừng cung cấp");
        }

        const startDate = new Date();
        const endDate = addSubscriptionDuration(startDate, plan.duration);
        const method = String(paymentMethod || 'WALLET').toUpperCase();
        if (!['WALLET', 'PAYOS'].includes(method)) {
            throw new Error('Phương thức thanh toán thuê bao không hợp lệ');
        }
        const subscription = await subscriptionRepository.createSubscription({
            userId,
            vehicleId,
            planId,
            slotId,
            startDate,
            endDate,
            autoRenew: autoRenew === true,
            paymentMethod: method,
        });
        if (method === 'PAYOS') {
            try {
                const paymentLink = await paymentService.createPaymentLinkForPendingPayment(
                    userId,
                    {
                        paymentId: subscription.payment_id,
                        amount: plan.price,
                        description: `Thue bao ${subscription.id.slice(0, 10)}`,
                    }
                );
                return { ...subscription, payment_link: paymentLink };
            } catch (error) {
                await subscriptionRepository.cancelUnlinkedPendingSubscription(
                    subscription.id,
                    userId
                );
                throw error;
            }
        }
        return subscription;
    }

    async renewSubscription(userId, subscriptionId){
        if(!subscriptionId){
            throw new Error('Thiếu mã gói thuê bao cần gia hạn');
        }
        return await subscriptionRepository.renewSubscription(userId, subscriptionId);
    }

    async getMySubscriptions(userId){
        return await subscriptionRepository.getUserSubscriptions(userId);
    }
}


module.exports  = new SubscriptionService();