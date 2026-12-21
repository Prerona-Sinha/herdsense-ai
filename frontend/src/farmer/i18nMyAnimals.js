const TM = {
  en: {
    my_loading: 'Loading your animals.',
    my_empty: 'You have no animals yet. Press 1 on the main menu to add animals.',
    my_summary: 'You have {total} animals in total. {list}. Press hash for the main menu.',
    my_total: 'Total',
    my_back: 'Main menu',
    err_load_failed: 'Could not load your animals. Please try again.',
  },
  hi: {
    my_loading: 'आपके पशु लोड हो रहे हैं।',
    my_empty: 'अभी आपका कोई पशु नहीं है। मुख्य मेनू में 1 दबाकर पशु जोड़ें।',
    my_summary: 'आपके कुल {total} पशु हैं। {list}। मुख्य मेनू के लिए हैश दबाएं।',
    my_total: 'कुल',
    my_back: 'मुख्य मेनू',
    err_load_failed: 'आपके पशु लोड नहीं हो सके। कृपया फिर कोशिश करें।',
  },
  bn: {
    my_loading: 'আপনার পশু লোড হচ্ছে।',
    my_empty: 'আপনার এখনও কোনো পশু নেই। প্রধান মেনুতে 1 চেপে পশু যোগ করুন।',
    my_summary: 'আপনার মোট {total}টি পশু আছে। {list}। প্রধান মেনুর জন্য হ্যাশ চাপুন।',
    my_total: 'মোট',
    my_back: 'প্রধান মেনু',
    err_load_failed: 'আপনার পশু লোড করা যায়নি। আবার চেষ্টা করুন।',
  },
}

export function tm(lang, key, vars = {}) {
  const raw = (TM[lang] && TM[lang][key]) || TM.en[key] || key
  return raw.replace(/\{(\w+)\}/g, (_, name) => (vars[name] === undefined ? '' : String(vars[name])))
}
