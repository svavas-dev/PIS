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
