import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { enquiries, getDb } from '@/db';
import { sendPlatformEmail } from '@/lib/email';
import { getBoolSetting, getSetting } from '@/lib/platform-settings';

const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Please enter a valid email address'),
  businessName: z.string().trim().max(140).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  packageInterest: z
    .enum(['starter', 'essential', 'commerce', 'custom'])
    .optional()
    .default('custom'),
  budget: z.string().trim().max(80).optional().default(''),
  message: z.string().trim().min(10, 'Tell us a little more about your project').max(4000)
});

export async function POST(request: Request) {
  try {
    if (!getBoolSetting('site.enquiriesOpen')) {
      return NextResponse.json(
        { error: 'Enquiries are temporarily paused. Please check back soon.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = enquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid enquiry details' },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = `enq_${crypto.randomUUID()}`;
    const now = new Date();
    const data = parsed.data;

    db.insert(enquiries)
      .values({
        id,
        name: data.name,
        email: data.email.toLowerCase(),
        businessName: data.businessName,
        phone: data.phone,
        packageInterest: data.packageInterest,
        budget: data.budget,
        message: data.message,
        status: 'new',
        createdAt: now
      })
      .run();

    const adminEmail = getSetting('site.notificationEmail') || 'hello@bytecrushed.com';
    await sendPlatformEmail({
      to: adminEmail,
      subject: `New bytecrushed enquiry — ${data.businessName || data.name} (${data.packageInterest})`,
      text: `Name: ${data.name}\nEmail: ${data.email}\nBusiness: ${data.businessName}\nPackage: ${data.packageInterest}\nBudget: ${data.budget}\n\n${data.message}`,
      html: `<p><strong>Name:</strong> ${data.name}</p><p><strong>Email:</strong> ${data.email}</p><p><strong>Business:</strong> ${data.businessName || '—'}</p><p><strong>Package:</strong> ${data.packageInterest}</p><p><strong>Budget:</strong> ${data.budget || '—'}</p><hr /><p>${data.message.replace(/\n/g, '<br />')}</p>`
    }).catch(() => {});

    return NextResponse.json(
      {
        ok: true,
        enquiry: { id, createdAt: now.toISOString() }
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to submit enquiry' },
      { status: 500 }
    );
  }
}
