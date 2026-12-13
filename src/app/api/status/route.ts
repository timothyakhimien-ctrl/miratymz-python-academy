import { NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import { getAllSchools } from '@/lib/schools';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function maskEmail(email?: string | null): string {
  if (!email) return '';
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 1) return '***' + (atIdx >= 0 ? trimmed.slice(atIdx) : '');
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx);
  const visibleStart = local.slice(0, Math.min(2, local.length));
  return `${visibleStart}${'*'.repeat(Math.max(3, local.length - visibleStart.length))}${domain}`;
}

function maskPhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\s+/g, '');
  if (digits.length <= 6) return '***' + digits.slice(-2);
  return `${digits.slice(0, 3)}${'*'.repeat(digits.length - 7)}${digits.slice(-4)}`;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = searchParams.get('q')?.trim();

    if (!rawQuery) {
      return NextResponse.json({ error: 'Please enter a Tracking ID, Email, or Phone number.' }, { status: 400 });
    }

    // Sanitize search query input
    const query = rawQuery.replace(/[,%()\"\'\\]/g, '').trim();
    if (!query) {
      return NextResponse.json({ error: 'Please enter a valid Tracking ID, Email, or Phone number.' }, { status: 400 });
    }

    const supabase = getServiceSupabase();

    // Query registrations by tracking_id, email, or phone
    const { data: records, error } = await supabase
      .from('registrations')
      .select('*')
      .or(`tracking_id.eq.${query.toUpperCase()},email.ilike.${query},phone.eq.${query}`)
      .order('created_at', { ascending: false });

    if (error || !records || records.length === 0) {
      return NextResponse.json(
        { error: 'No registration record found matching that search. Please check your Tracking ID or Phone number.' },
        { status: 404 }
      );
    }

    // Prioritize Approved / Added to VIP Group / Under Review over Pending records
    const statusPriority: Record<string, number> = {
      'Added to VIP Group': 1,
      'Approved': 2,
      'Under Review': 3,
      'Declined': 4,
      'Pending': 5,
    };

    const sortedRecords = [...records].sort((a, b) => {
      const pA = statusPriority[a.status] || 99;
      const pB = statusPriority[b.status] || 99;
      if (pA !== pB) return pA - pB;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    const record = sortedRecords[0];

    // Fetch settings
    let whatsappLink = null;
    let bankDetails = null;
    let adminPhone = null;
    let courseGuideUrl = null;

    const { data: settings } = await supabase
      .from('admin_settings')
      .select('*')
      .eq('id', 1)
      .single();

    adminPhone = settings?.support_phone || '2348100000000';

    // Only approved students who have been verified can download the complimentary course guide PDF
    if (record.status === 'Approved' || record.status === 'Added to VIP Group') {
      whatsappLink = settings?.whatsapp_group_link || null;
      courseGuideUrl = `/api/course-guide/download?trackingId=${encodeURIComponent(record.tracking_id)}`;
    }

    if (record.status === 'Pending' || record.status === 'Declined') {
      if (record.category === 'school') {
        const schools = await getAllSchools();
        const matchedSchool = schools.find(
          (s) =>
            (record.school_id && s.id === record.school_id) ||
            (record.institution && s.name.toLowerCase() === String(record.institution).toLowerCase())
        );

        if (matchedSchool) {
          bankDetails = {
            hasPaymentConfigured: Boolean(matchedSchool.hasPaymentConfigured),
            schoolName: matchedSchool.name,
            bankName: matchedSchool.bankName || '',
            accountNumber: matchedSchool.accountNumber || '',
            accountName: matchedSchool.accountName || '',
            paymentInstructions: matchedSchool.paymentInstructions || '',
          };
        }
      }

      if (!bankDetails) {
        bankDetails = {
          hasPaymentConfigured: true,
          bankName: settings?.bank_name || 'OPay / PalmPay',
          accountNumber: settings?.account_number || '8100000000',
          accountName: settings?.account_name || 'MiraTymz Programming Academy',
        };
      }
    }

    const safeStatusNotice =
      record.status === 'Declined'
        ? 'Your submitted receipt could not be validated or the transfer was not confirmed in our records. Please upload a clearer transfer receipt below or contact Admissions.'
        : null;

    return NextResponse.json(
      {
        success: true,
        registration: {
          trackingId: record.tracking_id,
          fullName: record.full_name,
          email: maskEmail(record.email),
          phone: maskPhone(record.phone),
          institution: record.institution,
          department: record.department,
          category: record.category,
          amount: record.amount,
          status: record.status,
          hasReceipt: Boolean(record.receipt_url),
          statusNotice: safeStatusNotice,
          createdAt: record.created_at,
          paidAt: record.paid_at,
          approvedAt: record.approved_at,
          schoolId: record.school_id,
          schoolName: record.school_name,
        },
        whatsappLink,
        adminPhone,
        courseGuideUrl,
        bankDetails,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          'Surrogate-Control': 'no-store',
        },
      }
    );
  } catch (err: any) {
    console.error('Status Query Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
