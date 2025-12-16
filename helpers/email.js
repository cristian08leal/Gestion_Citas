import nodemailer from "nodemailer";

import 'dotenv/config';

export const enviarCorreo = async (destinatario, asunto, mensaje) => {
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 465),
      secure: String(process.env.SMTP_SECURE || "true") === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: (process.env.SMTP_PASS || "").replace(/ /g, ""),
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || '"Sistema de Citas Médicas" <no-reply@example.com>',
      to: destinatario,
      subject: asunto,
      html: mensaje,
    });

    console.log("📧 Correo enviado correctamente →", destinatario);
  } catch (error) {
    console.error("❌ Error enviando correo:", error);
  }
};
