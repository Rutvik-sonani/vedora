import nodemailer from "nodemailer";
import { Customer } from "../models/commerce";
import { Notification } from "../models/operations";
import { orderSmsConfigured, sendFast2SmsTemplate } from "./fast2sms";

function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_FROM?.trim());
}

export async function sendPlainEmail(to: string, subject: string, text: string) {
  if (!smtpConfigured()) return false;
  await sendEmail(to, subject, text);
  return true;
}

async function sendEmail(to: string, subject: string, text: string) {
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" } : undefined,
  });
  await transport.sendMail({ from: process.env.SMTP_FROM, to, subject, text });
}

export async function notifyCustomer(customerId: string, template: string, title: string, body: string) {
  await Notification.create({ audience: "customer", recipientId: customerId, channel: "in_app", template, title, body, status: "sent" });
  const customer = await Customer.findById(customerId);
  if (!customer) return;
  if (smtpConfigured() && customer.email) {
    try {
      await sendEmail(customer.email, title, `${body}\n\nVEDORA CRUNCHY FOOD LLP`);
      await Notification.create({ audience: "customer", recipientId: customerId, channel: "email", template, title, body, status: "sent" });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 180) : "Email could not be sent.";
      await Notification.create({ audience: "customer", recipientId: customerId, channel: "email", template, title, body, status: "failed", error: message });
    }
  }
  const messageId = process.env.FAST2SMS_ORDER_MESSAGE_ID?.trim();
  if (orderSmsConfigured() && messageId && customer.phone) {
    try {
      await sendFast2SmsTemplate(messageId, `${title}|${body}`.slice(0, 80), customer.phone);
      await Notification.create({ audience: "customer", recipientId: customerId, channel: "sms", template, title, body, status: "sent" });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 180) : "SMS could not be sent.";
      await Notification.create({ audience: "customer", recipientId: customerId, channel: "sms", template, title, body, status: "failed", error: message });
    }
  }
}
