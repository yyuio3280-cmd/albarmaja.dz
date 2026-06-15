import { kv } from '@vercel/kv';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ status: 'error', message: 'Method not allowed' });
    }

    try {
        const { action } = req.body;

        // 1. لوحة تحكم المسؤول لجلب الطلاب
        if (action === 'get_students') {
            const { code } = req.body;
            if (code !== '201010') {
                return res.status(401).json({ status: 'error', message: 'الرمز السري خاطئ! غير مصرح لك.' });
            }

            const keys = await kv.keys('student:*');
            const students = [];

            for (const key of keys) {
                const data = await kv.get(key);
                if (data) students.push(data);
            }

            // ترتيب الطلاب من الأحدث للأقدم
            students.sort((a, b) => b.id.localeCompare(a.id));

            return res.status(200).json({ status: 'success', students });
        }

        // 2. تسجيل طالب جديد وتوليد الرقم التلقائي
        if (action === 'register') {
            const { first_name, last_name, instagram } = req.body;

            if (!first_name || !last_name || !instagram) {
                return res.status(400).json({ status: 'error', message: 'الرجاء ملء جميع الحقول المطلوبة!' });
            }

            let cleanInstagram = instagram.trim();
            if (cleanInstagram.startsWith('@')) {
                cleanInstagram = cleanInstagram.substring(1);
            }

            // عداد تلقائي في قاعدة البيانات لتوليد رقم فريد
            const currentId = await kv.incr('student_counter');
            // تحويل الرقم إلى تنسيق من 10 أرقام فريد
            const formattedId = String(currentId).padStart(10, '0');
            
            const currentTime = new Date().toISOString().replace('T', ' ').substring(0, 19);

            const studentInfo = {
                id: formattedId,
                name: `${first_name.trim()} ${last_name.trim()}`,
                instagram: `@${cleanInstagram}`,
                registered_at: currentTime
            };

            // حفظ البيانات في KV
            await kv.set(`student:${formattedId}`, studentInfo);

            return res.status(200).json({ status: 'success', user_id: formattedId });
        }

        return res.status(400).json({ status: 'error', message: 'Unknown action' });

    } catch (error) {
        return res.status(500).json({ status: 'error', message: error.message });
    }
}
