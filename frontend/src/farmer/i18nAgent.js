const STR = {
  ag_updates_title: { en: 'Assistant updates', hi: 'सहायक के अपडेट', bn: 'সহকারীর আপডেট' },
  ag_propose: {
    en: 'The monitoring assistant suggests calling your vet now.',
    hi: 'निगरानी सहायक सुझाव देता है कि अभी अपने पशु चिकित्सक को फोन करें।',
    bn: 'পর্যবেক্ষণ সহকারী পরামর্শ দিচ্ছে এখনই আপনার পশু চিকিৎসককে ফোন করুন।',
  },
  ag_keys: {
    en: 'Press 2 to approve the call, or 3 to decline.',
    hi: 'कॉल मंज़ूर करने के लिए 2 दबाएं, या मना करने के लिए 3।',
    bn: 'কল অনুমোদন করতে ২ চাপুন, বা না করতে ৩ চাপুন।',
  },
  ag_btn_yes: { en: 'Approve call to vet', hi: 'पशु चिकित्सक को कॉल मंज़ूर करें', bn: 'পশু চিকিৎসককে কল অনুমোদন করুন' },
  ag_btn_no: { en: 'Decline', hi: 'मना करें', bn: 'না করুন' },
  ag_done_yes: {
    en: 'Approved. Calling your vet now.',
    hi: 'मंज़ूर किया गया। अभी पशु चिकित्सक को फोन किया जा रहा है।',
    bn: 'অনুমোদিত। এখনই পশু চিকিৎসককে ফোন করা হচ্ছে।',
  },
  ag_done_novet: {
    en: 'Approved, but no vet number is saved. Open menu 9 to save one.',
    hi: 'मंज़ूर किया गया, लेकिन पशु चिकित्सक का नंबर सेव नहीं है। नंबर सेव करने के लिए मेन्यू 9 खोलें।',
    bn: 'অনুমোদিত, কিন্তু পশু চিকিৎসকের নম্বর সেভ করা নেই। নম্বর সেভ করতে মেনু ৯ খুলুন।',
  },
  ag_done_no: { en: 'Declined. No call will be made.', hi: 'मना किया गया। कोई कॉल नहीं की जाएगी।', bn: 'না করা হয়েছে। কোনো কল করা হবে না।' },
  ag_a_flag_herd_event: {
    en: 'The assistant found many sick animals at once and raised an alert.',
    hi: 'सहायक ने एक साथ कई बीमार पशु पाए और चेतावनी दी।',
    bn: 'সহকারী একসাথে অনেক অসুস্থ প্রাণী পেয়েছে এবং সতর্কতা দিয়েছে।',
  },
  ag_a_escalate_alert: {
    en: 'The assistant reminded you about an alert you had not seen.',
    hi: 'सहायक ने एक ऐसी चेतावनी की याद दिलाई जो आपने नहीं देखी थी।',
    bn: 'সহকারী এমন একটি সতর্কতার কথা মনে করিয়েছে যা আপনি দেখেননি।',
  },
  ag_a_auto_resolve_alert: {
    en: 'The assistant closed an alert because the animal is well again.',
    hi: 'सहायक ने एक चेतावनी बंद की क्योंकि पशु फिर से ठीक है।',
    bn: 'প্রাণীটি আবার সুস্থ হওয়ায় সহকারী একটি সতর্কতা বন্ধ করেছে।',
  },
  ag_a_call_vet: {
    en: 'The assistant suggested calling your vet.',
    hi: 'सहायक ने पशु चिकित्सक को फोन करने का सुझाव दिया।',
    bn: 'সহকারী পশু চিকিৎসককে ফোন করার পরামর্শ দিয়েছে।',
  },
}

export function tg(lang, key) {
  const e = STR[key]
  if (!e) return key
  return e[lang] || e.en
}
