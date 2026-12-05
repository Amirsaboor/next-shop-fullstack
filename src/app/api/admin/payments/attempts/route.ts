import { connection, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db/connect';
import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';
import PaymentAttempt from '@/modules/payments/models/payment-attempt.model';
import Shipment from '@/modules/orders/models/shipment.model';
export async function GET() {
  await connection();
  try {
    await requireAdmin();
    await connectToDatabase();
    const attempts = await PaymentAttempt.find({ status: { $in: ['pending','processing'] } })
      .sort({ createdAt: -1 }).limit(100).populate('order','orderNumber total currency status').lean();
    const orderIds = attempts.map((attempt) => (attempt.order as unknown as { _id: { toString(): string } })._id);
    const shipments = orderIds.length ? await Shipment.find({ order: { $in: orderIds } }).select('order status').lean() : [];
    const shipmentsByOrder = new Map<string, Array<{ status: string }>>();
    for (const shipment of shipments) {
      const key = shipment.order.toString();
      const current = shipmentsByOrder.get(key) ?? [];
      current.push({ status: shipment.status });
      shipmentsByOrder.set(key, current);
    }
    return NextResponse.json({ success: true, data: attempts.map((attempt)=>{
      const order = attempt.order as unknown as { _id: { toString(): string }; orderNumber: string; total: number; currency: string; status: string };
      return { ...attempt, amount:attempt.amount.toString(), order: { ...order, shipments: shipmentsByOrder.get(order._id.toString()) ?? [] } };
    }) });
  } catch (error) {
    return handleApiError(error, 'GET /api/admin/payments/attempts error:', 'خطا در دریافت درخواست‌های پرداخت');
  }
}
