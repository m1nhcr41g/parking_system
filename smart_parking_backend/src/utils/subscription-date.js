const addMonths = (date, months) => {
  const result = new Date(date);
  const dayOfMonth = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDayOfMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();
  result.setDate(Math.min(dayOfMonth, lastDayOfMonth));
  return result;
};

const addSubscriptionDuration = (startDate, duration) => {
  const endDate = new Date(startDate);
  if (Number.isNaN(endDate.getTime())) {
    throw new Error('Thời gian bắt đầu gói không hợp lệ');
  }

  switch (duration) {
    case 'WEEKLY':
      endDate.setDate(endDate.getDate() + 7);
      return endDate;
    case 'MONTHLY':
      return addMonths(endDate, 1);
    case 'HALF_YEAR':
      return addMonths(endDate, 6);
    case 'YEARLY':
      return addMonths(endDate, 12);
    default:
      throw new Error('Thời hạn gói thuê bao không hợp lệ');
  }
};

module.exports = { addSubscriptionDuration };
