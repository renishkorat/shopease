
// import "dotenv/config";
// import nodemailer from "nodemailer";

// const transporter = nodemailer.createTransport({
//   service: "gmail",
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// export const sendOTPEmail = async (email, otp, purpose) => {
//   const subject =
//     purpose === "register"
//       ? "ShopEase - Email Verification OTP"
//       : "ShopEase - Login Verification OTP";

//   return transporter.sendMail({
//     from: `"ShopEase" <${process.env.EMAIL_USER}>`,
//     to: email,
//     subject,
//     html: `
//       <div style="font-family:Arial;padding:25px">
//         <h2>ShopEase Email Verification</h2>
//         <p>Your verification OTP is:</p>
//         <h1 style="letter-spacing:8px;color:#e11d48">${otp}</h1>
//         <p>This OTP expires in 5 minutes.</p>
//         <p>Do not share this OTP with anyone.</p>
//         <p>Thank you,<br/>ShopEase Team</p>
//       </div>
//     `,
//   });
// };

// export default transporter;





// import "dotenv/config";
// import nodemailer from "nodemailer";

// if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
//   console.error("EMAIL_USER or EMAIL_PASS is missing in .env");
// }

// const transporter = nodemailer.createTransport({
//   service: "gmail",
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS?.replace(/\s+/g, ""),
//   },
//   logger: true,
//   debug: true,
// });

// export const verifyEmailConnection = async () => {
//   try {
//     await transporter.verify();
//     console.log("Gmail SMTP connection successful!");
//     return true;
//   } catch (error) {
//     console.error("GMAIL SMTP CONNECTION ERROR:", error);
//     return false;
//   }
// };

// export const sendOTPEmail = async (email, otp, purpose) => {
//   try {
//     const subject =
//       purpose === "register"
//         ? "ShopEase - Email Verification OTP"
//         : "ShopEase - Login Verification OTP";

//     const info = await transporter.sendMail({
//       from: {
//         name: "ShopEase",
//         address: process.env.EMAIL_USER,
//       },
//       to: email,
//       subject,
//       text: `Your ShopEase OTP is ${otp}. It expires in 5 minutes. Do not share it with anyone.`,
//       html: `
//         <div style="font-family:Arial,sans-serif;padding:25px">
//           <h2>ShopEase Email Verification</h2>
//           <p>Your verification OTP is:</p>
//           <h1 style="letter-spacing:8px;color:#e11d48">
//             ${otp}
//           </h1>
//           <p>This OTP expires in 5 minutes.</p>
//           <p>Do not share this OTP with anyone.</p>
//           <p>Thank you,<br/>ShopEase Team</p>
//         </div>
//       `,
//     });

//     console.log("OTP EMAIL ACCEPTED:", {
//       messageId: info.messageId,
//       accepted: info.accepted,
//       rejected: info.rejected,
//       response: info.response,
//     });

//     return info;
//   } catch (error) {
//     console.error("OTP EMAIL SENDING ERROR:", {
//       message: error.message,
//       code: error.code,
//       response: error.response,
//       responseCode: error.responseCode,
//     });

//     throw error;
//   }
// };

// export default transporter;




import "dotenv/config";
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendOTPEmail = async (email, otp, purpose) => {
  const isAdmin = purpose === "admin-login";
  const isForgotPassword = purpose === "forgot-password";

  const subject = isAdmin
    ? "ShopEase - Admin Login OTP"
    : isForgotPassword
      ? "ShopEase - Password Reset OTP"
      : purpose === "register"
        ? "ShopEase - Email Verification OTP"
        : "ShopEase - Login Verification OTP";

  const info = await transporter.sendMail({
    from: `"ShopEase" <${process.env.EMAIL_USER}>`,
    to: email,
    subject,
    html: `
      <div style="font-family:Arial;padding:25px">
        <h2>ShopEase ${isAdmin ? "Admin" : isForgotPassword ? "Password Reset" : "Email"} Verification</h2>
        <p>Your verification OTP is:</p>
        <h1 style="letter-spacing:8px;color:#e11d48">${otp}</h1>
        <p>This OTP expires in 5 minutes.</p>
        <p>Do not share this OTP with anyone.</p>
        <p>Thank you,<br/>ShopEase Team</p>
      </div>
    `,
  });

  console.log("OTP email accepted:", {
    purpose,
    recipient: email,
    messageId: info.messageId,
    accepted: info.accepted,
    rejected: info.rejected,
  });

  return info;
};

export default transporter;
