// Describes everything the admin panel can manage. Adding a field here adds it to the admin forms.
const CATEGORIES = ['Education', 'Health', 'Water and sanitation', 'Relief', 'Livelihood', 'Food and winter aid', 'Transport', 'Administration', 'Other'];
const METHODS = ['Bank transfer', 'bKash', 'Nagad', 'Cash', 'Cheque', 'In kind', 'Other'];
const CURRENCIES = ['BDT', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SAR', 'AED', 'QAR', 'KWD', 'OMR', 'MYR', 'SGD', 'JPY'];

const bi = (n, l, t = 'text', extra = {}) => [
  { n: `${n}_en`, l: `${l} (English)`, t, ...extra },
  { n: `${n}_bn`, l: `${l} (বাংলা)`, t, ...extra, req: false }
];

const resources = {
  donations: {
    group: 'Accounts', label: 'Donations', bn: 'অনুদান', one: 'Donation', table: 'donations', lead: 'donor_name', order: 't.date DESC, t.id DESC',
    search: ['donor_name', 'receipt_no', 'reference', 'donor_email'], filters: ['year', 'status'], sum: 'amount_bdt',
    list: [['date', 'Date'], ['receipt_no', 'Receipt'], ['donor_name', 'Donor'], ['donor_country', 'Country'], ['method', 'Method'], ['program', 'For'], ['amount_bdt', 'Taka', 'money'], ['status', 'Status', 'status']],
    help: 'Record every gift here. Only entries marked "verified" are counted on the public transparency page. Gifts sent through the website form arrive as "pending" for you to check against the bank or bKash statement.',
    fields: [
      { n: 'date', l: 'Date received', t: 'date', def: 'today', req: true },
      { n: 'receipt_no', l: 'Receipt number', t: 'text', half: true },
      { n: 'status', l: 'Status', t: 'select', options: ['verified', 'pending', 'rejected'], def: 'verified', half: true },
      { n: 'donor_name', l: 'Donor name', t: 'text', req: true },
      { n: 'donor_country', l: 'Country', t: 'text', def: 'Bangladesh', half: true },
      { n: 'donor_phone', l: 'Phone', t: 'text', half: true },
      { n: 'donor_email', l: 'Email', t: 'text' },
      { n: 'amount', l: 'Amount as given', t: 'money', req: true, half: true },
      { n: 'currency', l: 'Currency', t: 'select', options: CURRENCIES, def: 'BDT', half: true },
      { n: 'amount_bdt', l: 'Value in taka (৳)', t: 'money', hint: 'For foreign currency, enter the taka amount the bank credited. For BDT gifts this is filled in automatically.' },
      { n: 'method', l: 'Received by', t: 'select', options: METHODS, half: true },
      { n: 'program_id', l: 'Given for', t: 'fk', empty: 'General fund', half: true },
      { n: 'reference', l: 'Bank / bKash transaction reference', t: 'text' },
      { n: 'anonymous', l: 'Donor asked to stay anonymous', t: 'bool' },
      { n: 'note', l: 'Internal note', t: 'textarea' }
    ]
  },
  expenses: {
    group: 'Accounts', label: 'Expenses', bn: 'খরচ', one: 'Expense', table: 'expenses', lead: 'description', order: 't.date DESC, t.id DESC',
    search: ['description', 'payee', 'voucher_no'], filters: ['year', 'category'], sum: 'amount_bdt',
    list: [['date', 'Date'], ['voucher_no', 'Voucher'], ['category', 'Category'], ['program', 'Programme'], ['description', 'Spent on'], ['payee', 'Paid to'], ['amount_bdt', 'Taka', 'money']],
    help: 'Record what was spent, where and on what. Attach a photo of the voucher or receipt. Entries marked public appear in the "recent spending" list on the transparency page.',
    fields: [
      { n: 'date', l: 'Date', t: 'date', def: 'today', req: true },
      { n: 'voucher_no', l: 'Voucher number', t: 'text', half: true },
      { n: 'amount_bdt', l: 'Amount in taka (৳)', t: 'money', req: true, half: true },
      { n: 'category', l: 'Category', t: 'select', options: CATEGORIES, half: true },
      { n: 'program_id', l: 'Programme', t: 'fk', empty: 'Not tied to one programme', half: true },
      { n: 'description', l: 'What it was spent on', t: 'text', req: true },
      { n: 'payee', l: 'Paid to', t: 'text', half: true },
      { n: 'approved_by', l: 'Approved by', t: 'text', half: true },
      { n: 'receipt', l: 'Photo of voucher / receipt', t: 'image' },
      { n: 'show_public', l: 'Show this entry on the public transparency page', t: 'bool', def: 1 },
      { n: 'note', l: 'Internal note', t: 'textarea' }
    ]
  },
  programs: {
    group: 'Website', label: 'Programmes', bn: 'কর্মসূচি', one: 'Programme', table: 'programs', order: 't.sort, t.id', search: ['title_en', 'title_bn'],
    list: [['image', '', 'image'], ['title_en', 'Title'], ['reach_en', 'Reach'], ['sort', 'Order'], ['published', 'Live', 'bool']],
    fields: [
      ...bi('title', 'Title', 'text', { req: true }),
      { n: 'slug', l: 'Web address', t: 'slug' },
      ...bi('summary', 'Short summary', 'textarea'),
      ...bi('body', 'Full description', 'longtext'),
      ...bi('reach', 'One-line reach'),
      { n: 'image', l: 'Photograph', t: 'image' },
      { n: 'started_year', l: 'Year started', t: 'number', half: true },
      { n: 'sort', l: 'Display order', t: 'number', def: 0, half: true },
      { n: 'published', l: 'Show on the website', t: 'bool', def: 1 }
    ]
  },
  stories: {
    group: 'Website', label: 'Stories', bn: 'গল্প ও খবর', one: 'Story', table: 'stories', order: 't.date DESC, t.id DESC', search: ['title_en', 'title_bn'],
    list: [['image', '', 'image'], ['title_en', 'Title'], ['date', 'Date'], ['program', 'Programme'], ['published', 'Live', 'bool']],
    fields: [
      ...bi('title', 'Title', 'text', { req: true }),
      { n: 'slug', l: 'Web address', t: 'slug' },
      { n: 'date', l: 'Date', t: 'date', def: 'today', half: true },
      { n: 'program_id', l: 'Programme', t: 'fk', empty: 'None', half: true },
      ...bi('excerpt', 'Opening lines', 'textarea'),
      ...bi('body', 'Story', 'longtext'),
      { n: 'image', l: 'Photograph', t: 'image' },
      { n: 'published', l: 'Show on the website', t: 'bool', def: 1 }
    ]
  },
  gallery: {
    group: 'Website', label: 'Photos', bn: 'ছবি', one: 'Photo', table: 'gallery', order: 't.sort, t.id DESC', search: ['caption_en', 'caption_bn'],
    list: [['image', '', 'image'], ['caption_en', 'Caption'], ['program', 'Programme'], ['sort', 'Order'], ['published', 'Live', 'bool']],
    fields: [
      { n: 'image', l: 'Photograph', t: 'image' },
      ...bi('caption', 'Caption'),
      { n: 'program_id', l: 'Programme', t: 'fk', empty: 'None', half: true },
      { n: 'date', l: 'Date taken', t: 'date', half: true },
      { n: 'sort', l: 'Display order', t: 'number', def: 0, half: true },
      { n: 'published', l: 'Show on the website', t: 'bool', def: 1 }
    ]
  },
  stats: {
    group: 'Website', label: 'Impact numbers', bn: 'সংখ্যায় কাজ', one: 'Number', table: 'stats', order: 't.sort, t.id', search: ['label_en'],
    list: [['value', 'Number'], ['suffix', 'Suffix'], ['label_en', 'Label'], ['sort', 'Order']],
    help: 'The large numbers on the home page. Use only figures you can back up from your own records.',
    fields: [
      { n: 'value', l: 'Number', t: 'number', req: true, decimal: true, half: true },
      { n: 'suffix', l: 'Suffix (for example +)', t: 'text', half: true },
      ...bi('label', 'Label', 'text', { req: true }),
      { n: 'sort', l: 'Display order', t: 'number', def: 0 }
    ]
  },
  milestones: {
    group: 'Website', label: 'Timeline', bn: 'পথচলা', one: 'Milestone', table: 'milestones', order: 't.sort, t.id', search: ['title_en'],
    list: [['year', 'Year'], ['title_en', 'Title'], ['sort', 'Order']],
    fields: [
      { n: 'year', l: 'Year', t: 'text', req: true, half: true },
      { n: 'sort', l: 'Display order', t: 'number', def: 0, half: true },
      ...bi('title', 'Title', 'text', { req: true }),
      ...bi('text', 'What happened', 'textarea')
    ]
  },
  team: {
    group: 'Website', label: 'Committee', bn: 'কমিটি', one: 'Member', table: 'team', order: 't.sort, t.id', search: ['name_en', 'name_bn'],
    list: [['photo', '', 'image'], ['name_en', 'Name'], ['role_en', 'Role'], ['sort', 'Order'], ['published', 'Live', 'bool']],
    fields: [
      ...bi('name', 'Name', 'text', { req: true }),
      ...bi('role', 'Role'),
      { n: 'photo', l: 'Portrait', t: 'image' },
      { n: 'sort', l: 'Display order', t: 'number', def: 0, half: true },
      { n: 'published', l: 'Show on the website', t: 'bool', def: 1 }
    ]
  },
  documents: {
    group: 'Website', label: 'Documents', bn: 'নথিপত্র', one: 'Document', table: 'documents', order: 't.year DESC, t.sort, t.id DESC', search: ['title_en', 'title_bn'],
    list: [['title_en', 'Title'], ['kind', 'Type'], ['year', 'Year'], ['file', 'File', 'file'], ['published', 'Live', 'bool']],
    help: 'Audit reports, annual reports and registration certificates as PDF files. Published documents are listed on the transparency page for donors to download.',
    fields: [
      ...bi('title', 'Title', 'text', { req: true }),
      { n: 'kind', l: 'Type', t: 'select', options: ['Annual report', 'Audit report', 'Registration certificate', 'Other'], half: true },
      { n: 'year', l: 'Year', t: 'text', half: true },
      { n: 'file', l: 'PDF file', t: 'file' },
      { n: 'sort', l: 'Display order', t: 'number', def: 0, half: true },
      { n: 'published', l: 'Show on the website', t: 'bool', def: 1 }
    ]
  },
  messages: {
    group: 'Inbox', label: 'Messages', bn: 'বার্তা', one: 'Message', table: 'messages', lead: 'name', order: 't.is_read, t.id DESC', search: ['name', 'email', 'subject'], noCreate: true,
    list: [['created_at', 'Received'], ['name', 'From'], ['country', 'Country'], ['subject', 'Subject'], ['is_read', 'Read', 'bool']],
    fields: [
      { n: 'name', l: 'From', t: 'text' }, { n: 'email', l: 'Email', t: 'text', half: true }, { n: 'country', l: 'Country', t: 'text', half: true },
      { n: 'subject', l: 'Subject', t: 'text' }, { n: 'body', l: 'Message', t: 'longtext' }
    ]
  }
};

const settingGroups = [
  { title: 'Launch', fields: [
    { n: 'demo_mode', l: 'Show the "preview build, sample content" ribbon on the public site', t: 'bool', hint: 'Turn this off only after you have replaced the sample numbers, stories and ledger entries with real ones.' }
  ] },
  { title: 'Organisation', fields: [
    ...bi('org_name', 'Name'), { n: 'founded_year', l: 'Working since (year)', t: 'text', half: true }, { n: 'reg_no', l: 'Registration number', t: 'text', half: true },
    ...bi('reg_authority', 'Registered with'), ...bi('address', 'Address'),
    { n: 'phone', l: 'Phone', t: 'text', half: true }, { n: 'whatsapp', l: 'WhatsApp number', t: 'text', half: true },
    { n: 'email', l: 'Email', t: 'text' },
    { n: 'notify_email', l: 'Send website notifications to', t: 'text', hint: 'New messages and donation reports from the website are emailed here. Needs outgoing email to be set up on the server; separate several addresses with commas.' },
    { n: 'facebook', l: 'Facebook page link', t: 'text', half: true }, { n: 'youtube', l: 'YouTube link', t: 'text', half: true }
  ] },
  { title: 'Home page', fields: [
    ...bi('hero_title', 'Headline', 'textarea'), ...bi('hero_sub', 'Text under the headline', 'textarea'), ...bi('intro', 'Introduction statement', 'textarea'),
    ...bi('quote', 'Quote on the photo band', 'textarea'), ...bi('quote_by', 'Who said it'),
    { n: 'banner_image', l: 'Wide photograph behind the quote', t: 'image' }
  ] },
  { title: 'About page', fields: [
    ...bi('about', 'Our story', 'longtext'), ...bi('mission', 'Mission', 'textarea'), ...bi('reach', 'How to reach Charshiba', 'textarea'),
    { n: 'about_image', l: 'About page photograph', t: 'image' },
    { n: 'map_embed_url', l: 'Google Maps embed link', t: 'text', hint: 'In Google Maps choose Share > Embed a map and paste only the address inside src="...".' }
  ] },
  { title: 'Donation details', fields: [
    { n: 'bank_account_name', l: 'Bank account name', t: 'text' }, { n: 'bank_name', l: 'Bank', t: 'text', half: true }, { n: 'bank_branch', l: 'Branch', t: 'text', half: true },
    { n: 'bank_account_no', l: 'Account number', t: 'text', half: true }, { n: 'bank_routing', l: 'Routing number', t: 'text', half: true },
    { n: 'bank_swift', l: 'SWIFT code (for gifts from abroad)', t: 'text' },
    { n: 'bkash', l: 'bKash number', t: 'text', half: true }, { n: 'nagad', l: 'Nagad number', t: 'text', half: true },
    ...bi('donate_note', 'Note shown on the donate page', 'textarea'),
    { n: 'usd_rate', l: 'Taka per US dollar (for approximate $ figures)', t: 'text', half: true },
    { n: 'donate_image', l: 'Donate page photograph', t: 'image' }
  ] }
];

module.exports = resources;
module.exports.settingGroups = settingGroups;
Object.defineProperty(module.exports, 'settingGroups', { enumerable: false });
