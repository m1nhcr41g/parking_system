const subscriptionRepository = require('../repositories/subcription.repository');
const { addSubscriptionDuration } = require('../utils/subscription-date');

class SubscriptionService{
    async getAllPlans(){
        return await subscriptionRepository.getAllPlans();
    }

    async subscribePlan(userId, { vehicleId, planId, autoRenew }){
        if(!vehicleId||!planId){
            throw new Error('vui long chon xe va goi thue bao can dang ki');
        }
        const plan = await subscriptionRepository.findPlanById(planId)
        if(!plan){
            throw new Error("Gói thuê bao không tồn tại hoặc đã ngừng cung cấp");
        }

        const startDate = new Date();
        const endDate = addSubscriptionDuration(startDate, plan.duration);
        return await subscriptionRepository.createSubscription({
            userId,
            vehicleId,
            planId,
            startDate,
            endDate,
            autoRenew: autoRenew === true,
        });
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