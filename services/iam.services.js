const axios = require("axios");

exports.getUserProfile = async (userId, token) => {
  try {
    const res = await axios.get(
      `${process.env.IAM_BASE_URL}/api/profile/${userId}`,
      {
        headers: {
          Authorization: token, // forward same JWT
        },
      }
    );

    return res.data;
  } catch (err) {
    console.error("IAM PROFILE FETCH FAILED:", err.message);
    return null; // Never crash PIS if IAM fails
  }
};
exports.getUsersByIds = async (userIds, token) => {
  try {
    const url = `${process.env.IAM_BASE_URL}/api/teamsprofile/users/bulk`;

 

    const response = await axios.post(
      url,
      { userIds },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        timeout: 5000, // 🔥 prevents hanging → no more 504
      }
    );

    console.log("✅ IAM RESPONSE RECEIVED");

    return response.data?.data || [];

  } catch (err) {
    console.error("❌ IAM ERROR:", err.message);

    // 🔥 VERY IMPORTANT: don't break KPI flow
    return [];
  }
};