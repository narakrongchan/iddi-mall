/* English / Khmer switch for the shop.
   Works on the finished page: every text the shop shows is looked up here and
   swapped for Khmer when the customer picks ខ្មែរ. Product names, prices and
   descriptions stay as written in the admin page. */
(function(){
const KEY = "shop-lang";
let lang = "en";
try { lang = localStorage.getItem(KEY) === "km" ? "km" : "en"; } catch {}
window.shopLang = lang;
document.documentElement.lang = lang;

const KM = {
  // Header, contact panel, catalog
  "Loading products…": "កំពុងផ្ទុកទំនិញ…",
  "Shop By Brand": "ទិញតាមម៉ាក",
  "All brands": "ម៉ាកទាំងអស់",
  "All": "ទាំងអស់",
  "🔥 Hot deals": "🔥 ប្រូម៉ូសិនពិសេស",
  "Hot Deals": "ប្រូម៉ូសិនពិសេស",
  // Newer home rows, menu pages, footer, colours, size finder, added-to-bag bar
  "Official NIKE · Under Armour · On distributor in Cambodia": "អ្នកចែកចាយផ្លូវការ NIKE · Under Armour · On នៅកម្ពុជា",
  "Order right here in Telegram": "កម្មង់នៅទីនេះតាម Telegram",
  "Game Day Ready": "ត្រៀមខ្លួនសម្រាប់ថ្ងៃប្រកួត",
  "Basketballs, jerseys and more": "បាល់បោះ អាវកីឡា និងច្រើនទៀត",
  "Run Your Best": "រត់ឱ្យអស់ពីសមត្ថភាព",
  "Running gear for every pace": "សម្ភារៈរត់សម្រាប់គ្រប់ល្បឿន",
  "Train Harder": "ហ្វឹកហាត់ឱ្យខ្លាំងជាងមុន",
  "Dumbbells now from $45": "ដាំបែល ចាប់ពី $45",
  "🔥 Sale": "🔥 បញ្ចុះតម្លៃ",
  "SAVE": "សន្សំ",
  "Season Sale": "បញ្ចុះតម្លៃតាមរដូវ",
  "Season Sale!": "បញ្ចុះតម្លៃតាមរដូវ!",
  "Save on selected NIKE, Under Armour and On gear while stock lasts.": "សន្សំលើទំនិញ NIKE, Under Armour និង On ដែលបានជ្រើសរើស ខណៈស្តុកនៅមាន។",
  "SHOP NOW": "ទិញឥឡូវនេះ",
  "Shop": "ទិញ",
  "Trending": "កំពុងពេញនិយម",
  "Customer name": "ឈ្មោះអតិថិជន",
  "“Use this space to share a real customer's words about ID Mall. Edit or delete it in the admin page, Home page tab.”": "“កន្លែងនេះសម្រាប់មតិពិតរបស់អតិថិជនអំពី ID Mall។ កែ ឬលុបវានៅទំព័រ admin ផ្ទាំង Home page។”",
  "Pay cash on delivery or by bank transfer. We confirm every order with you on Telegram before it ships.": "បង់ប្រាក់ពេលទទួលទំនិញ ឬផ្ទេរតាមធនាគារ។ យើងបញ្ជាក់រាល់ការកម្មង់ជាមួយអ្នកតាម Telegram មុនពេលដឹកជញ្ជូន។",
  "Pick your items and size, tap Place Order, and our team will message you on Telegram to confirm.": "ជ្រើសរើសទំនិញ និងទំហំ ចុច កម្មង់ ហើយក្រុមការងាររបស់យើងនឹងផ្ញើសារមកអ្នកតាម Telegram ដើម្បីបញ្ជាក់។",
  "Our Stores": "ហាងរបស់យើង",
  "Policy": "គោលការណ៍",
  "Customer Service": "សេវាអតិថិជន",
  "Shop menu": "ម៉ឺនុយហាង",
  "Cart is empty": "កាបូបទទេ",
  "Scroll left": "រំកិលទៅឆ្វេង",
  "Scroll right": "រំកិលទៅស្តាំ",
  "Previous": "មុន",
  "Next": "បន្ទាប់",
  "Previous photo": "រូបមុន",
  "Next photo": "រូបបន្ទាប់",
  "Sort": "តម្រៀប",
  "Sort products": "តម្រៀបទំនិញ",
  "Now Trending": "កំពុងពេញនិយម",
  "Newest": "ថ្មីបំផុត",
  "Price: Low to High": "តម្លៃ៖ ទាបទៅខ្ពស់",
  "Price: High to Low": "តម្លៃ៖ ខ្ពស់ទៅទាប",
  "Biggest Discount": "បញ្ចុះតម្លៃច្រើនបំផុត",
  "Men's": "បុរស",
  "Women's": "នារី",
  "Colour": "ពណ៌",
  "📏 Find my size": "📏 រកទំហំដែលត្រូវនឹងខ្ញុំ",
  "Foot length": "ប្រវែងជើង",
  "Stand on paper, mark your heel and longest toe, and measure the distance. Measure both feet and use the longer one.": "ឈរលើក្រដាស គូសចំណុចកែងជើង និងចុងម្រាមជើងវែងបំផុត រួចវាស់ចម្ងាយ។ វាស់ជើងទាំងពីរ ហើយយកជើងដែលវែងជាង។",
  "Show my size": "បង្ហាញទំហំរបស់ខ្ញុំ",
  "Enter your foot length in cm (for example 26.5).": "សូមបញ្ចូលប្រវែងជើងជា cm (ឧទាហរណ៍ 26.5)។",
  "Height": "កម្ពស់",
  "Weight": "ទម្ងន់",
  "I like my fit": "ខ្ញុំចូលចិត្តពាក់",
  "Regular": "ធម្មតា",
  "Tighter": "តឹងជាង",
  "Looser": "ធូរជាង",
  "Enter your height (cm) and weight (kg).": "សូមបញ្ចូលកម្ពស់ (cm) និងទម្ងន់ (kg)។",
  "This shoe fits small, so we added half a size.": "ស្បែកជើងនេះតូចជាងធម្មតា ដូច្នេះយើងបានបន្ថែមកន្លះលេខ។",
  "Closest size in stock.": "ទំហំជិតបំផុតដែលមានក្នុងស្តុក។",
  "This shoe fits small, so we added half a size. Closest size in stock.": "ស្បែកជើងនេះតូចជាងធម្មតា ដូច្នេះយើងបានបន្ថែមកន្លះលេខ។ ទំហំជិតបំផុតដែលមានក្នុងស្តុក។",
  "This item has a tight, body-hugging fit.": "ទំនិញនេះពាក់តឹងជាប់នឹងខ្លួន។",
  "This item has a tight, body-hugging fit. Closest size in stock.": "ទំនិញនេះពាក់តឹងជាប់នឹងខ្លួន។ ទំហំជិតបំផុតដែលមានក្នុងស្តុក។",
  "This is a guide. Not sure? Message us on Telegram and we'll help.": "នេះគ្រាន់តែជាការណែនាំ។ មិនប្រាកដ? ផ្ញើសារមកយើងតាម Telegram យើងនឹងជួយ។",
  "What's New": "អ្វីដែលថ្មី",
  "Benefits": "អត្ថប្រយោជន៍",
  "Added To Bag": "បានដាក់ក្នុងកាបូប",
  "Continue Shopping": "បន្តទិញទំនិញ",
  "Choose an option to see the product code": "ជ្រើសរើសជម្រើស ដើម្បីមើលលេខកូដទំនិញ",
  "Our Shop Locations": "ទីតាំងហាងរបស់យើង",
  "Our Shops": "ហាងរបស់យើង",
  "About Us ›": "អំពីយើង ›",
  "Create a free ID Mall account. Once your purchases reach $250, you become an ID Mall member and save 10% on full-price items, every time.": "បង្កើតគណនី ID Mall ដោយឥតគិតថ្លៃ។ នៅពេលការទិញរបស់អ្នកដល់ $250 អ្នកនឹងក្លាយជាសមាជិក ID Mall និងសន្សំបាន 10% លើទំនិញតម្លៃពេញរាល់ពេល។",
  "Creating an account is free. One account and membership per person.": "ការបង្កើតគណនីគឺឥតគិតថ្លៃ។ មួយនាក់មានគណនី និងសមាជិកភាពតែមួយ។",
  "Purchases are counted from paid orders placed in the ID Mall online shop while logged in to your account.": "ការទិញត្រូវបានរាប់ពីការកម្មង់ដែលបានបង់ប្រាក់ក្នុងហាងអនឡាញ ID Mall ពេលអ្នកបានចូលគណនី។",
  "Create Account": "បង្កើតគណនី",
  "My Account": "គណនីរបស់ខ្ញុំ",
  "Forgot Password": "ភ្លេចពាក្យសម្ងាត់",
  "Password": "ពាក្យសម្ងាត់",
  "Remember me": "ចងចាំខ្ញុំ",
  "LOG IN": "ចូលគណនី",
  "Don't have an account?": "មិនទាន់មានគណនី?",
  "Track Order": "តាមដានការកម្មង់",
  "First Name*": "នាមខ្លួន*",
  "Last Name*": "នាមត្រកូល*",
  "Phone*": "ទូរស័ព្ទ*",
  "Email*": "អ៊ីមែល*",
  "Password*": "ពាក្យសម្ងាត់*",
  "Requirements": "លក្ខខណ្ឌ",
  "First Name": "នាមខ្លួន",
  "Last Name": "នាមត្រកូល",
  "At least 8 characters": "យ៉ាងតិច ៨ តួ",
  "At least 1 letter": "យ៉ាងតិចអក្សរ ១",
  "At least 1 number": "យ៉ាងតិចលេខ ១",
  "Sign Up for ID Mall News": "ទទួលព័ត៌មានពី ID Mall",
  "Receive updates about new releases, promotions, events, and more.": "ទទួលព័ត៌មានអំពីទំនិញថ្មី ប្រូម៉ូសិន ព្រឹត្តិការណ៍ និងច្រើនទៀត។",
  "ID Mall does not share or sell personal information.": "ID Mall មិនចែករំលែក ឬលក់ព័ត៌មានផ្ទាល់ខ្លួនរបស់អ្នកឡើយ។",
  "CREATE ACCOUNT": "បង្កើតគណនី",
  "Already have an account?": "មានគណនីរួចហើយ?",
  "Remembered it?": "នឹកឃើញវិញហើយ?",
  "Enter your account email. If your account is linked to Telegram, we'll send a 6-digit code to your Telegram chat with our bot. If not, our team will contact you.": "បញ្ចូលអ៊ីមែលគណនីរបស់អ្នក។ ប្រសិនបើគណនីភ្ជាប់ជាមួយ Telegram យើងនឹងផ្ញើលេខកូដ ៦ ខ្ទង់ទៅកាន់ Telegram របស់អ្នក។ បើមិនដូច្នោះទេ ក្រុមការងាររបស់យើងនឹងទាក់ទងអ្នក។",
  "Code": "លេខកូដ",
  "New Password": "ពាក្យសម្ងាត់ថ្មី",
  "At least 8 characters, with letters and numbers.": "យ៉ាងតិច ៨ តួ មានទាំងអក្សរ និងលេខ។",
  "SEND CODE": "ផ្ញើលេខកូដ",
  "RESET PASSWORD": "ប្តូរពាក្យសម្ងាត់",
  "LOG OUT": "ចាកចេញ",
  "SAVED ✓": "បានរក្សាទុក ✓",
  "My orders": "ការកម្មង់របស់ខ្ញុំ",
  "My details": "ព័ត៌មានរបស់ខ្ញុំ",
  "No orders yet. Orders you place while logged in show here.": "មិនទាន់មានការកម្មង់ទេ។ ការកម្មង់ដែលអ្នកធ្វើពេលចូលគណនីនឹងបង្ហាញនៅទីនេះ។",
  "to create an account": "ដើម្បីបង្កើតគណនី",
  "Accounts are not available right now. Please contact us on Telegram.": "គណនីមិនអាចប្រើបាននៅពេលនេះទេ។ សូមទាក់ទងយើងតាម Telegram។",
  "My membership": "សមាជិកភាពរបស់ខ្ញុំ",
  "ID Mall Membership": "សមាជិកភាព ID Mall",
  "Sign up free with your Telegram account. Once your purchases reach $250, you become an ID Mall member and save 10% on full-price items, every time.": "ចុះឈ្មោះដោយឥតគិតថ្លៃជាមួយគណនី Telegram របស់អ្នក។ នៅពេលការទិញរបស់អ្នកដល់ $250 អ្នកនឹងក្លាយជាសមាជិក ID Mall និងសន្សំបាន 10% លើទំនិញតម្លៃពេញរាល់ពេល។",
  "MEMBER": "សមាជិក",
  "MEMBERSHIP": "សមាជិកភាព",
  "Your name": "ឈ្មោះរបស់អ្នក",
  "Signed up": "បានចុះឈ្មោះ",
  "Not signed up": "មិនទាន់ចុះឈ្មោះ",
  "Member benefits": "អត្ថប្រយោជន៍សមាជិក",
  "Membership terms": "លក្ខខណ្ឌសមាជិកភាព",
  "all full-price items": "ទំនិញតម្លៃពេញទាំងអស់",
  "total purchases to join": "ការទិញសរុបដើម្បីចូលជាសមាជិក",
  "sign up with Telegram": "ចុះឈ្មោះតាម Telegram",
  "Free": "ឥតគិតថ្លៃ",
  "Sign up": "ចុះឈ្មោះ",
  "Full name *": "ឈ្មោះពេញ *",
  "Birthday": "ថ្ងៃខែឆ្នាំកំណើត",
  "I agree to the membership terms": "ខ្ញុំយល់ព្រមលើលក្ខខណ្ឌសមាជិកភាព",
  "Join ID Mall Membership": "ចូលជាសមាជិក ID Mall",
  "Edit my details": "កែព័ត៌មានរបស់ខ្ញុំ",
  "Open in Telegram": "បើកក្នុង Telegram",
  "Membership uses your Telegram account. Open ID Mall in our Telegram bot to sign up and track your purchases: no password needed.": "សមាជិកភាពប្រើគណនី Telegram របស់អ្នក។ សូមបើក ID Mall ក្នុង Telegram bot របស់យើង ដើម្បីចុះឈ្មោះ និងតាមដានការទិញរបស់អ្នក៖ មិនត្រូវការពាក្យសម្ងាត់ទេ។",
  "✓ You're signed up. Every paid order counts toward your membership.": "✓ អ្នកបានចុះឈ្មោះហើយ។ រាល់ការកម្មង់ដែលបានបង់ប្រាក់ត្រូវបានរាប់បញ្ចូលក្នុងសមាជិកភាពរបស់អ្នក។",
  "Sign-up is free and uses your Telegram account. One membership per person.": "ការចុះឈ្មោះគឺឥតគិតថ្លៃ និងប្រើគណនី Telegram របស់អ្នក។ មួយនាក់មានសមាជិកភាពតែមួយ។",
  "Your membership starts once your total paid purchases reach $250. Delivery fees are not counted.": "សមាជិកភាពរបស់អ្នកចាប់ផ្តើម នៅពេលការទិញដែលបានបង់ប្រាក់សរុបដល់ $250។ ថ្លៃដឹកជញ្ជូនមិនត្រូវបានរាប់បញ្ចូលទេ។",
  "Purchases are counted from paid orders placed in the ID Mall Telegram shop.": "ការទិញត្រូវបានរាប់ពីការកម្មង់ដែលបានបង់ប្រាក់ក្នុងហាង ID Mall លើ Telegram។",
  "Members get 10% off all full-price items on every order.": "សមាជិកទទួលបានការបញ្ចុះតម្លៃ 10% លើទំនិញតម្លៃពេញទាំងអស់ ក្នុងរាល់ការកម្មង់។",
  "Sale and promotional items get no extra member discount. If an order has both, the 10% applies only to the full-price items.": "ទំនិញបញ្ចុះតម្លៃ និងប្រូម៉ូសិន មិនទទួលបានការបញ្ចុះតម្លៃសមាជិកបន្ថែមទេ។ ប្រសិនបើការកម្មង់មានទាំងពីរ ការបញ្ចុះ 10% អនុវត្តតែលើទំនិញតម្លៃពេញប៉ុណ្ណោះ។",
  "The member discount cannot be combined with other discounts or promotions.": "ការបញ្ចុះតម្លៃសមាជិក មិនអាចប្រើរួមជាមួយការបញ្ចុះតម្លៃ ឬប្រូម៉ូសិនផ្សេងទៀតបានទេ។",
  "Cancelled or refunded orders are removed from your total.": "ការកម្មង់ដែលបានលុបចោល ឬសងប្រាក់វិញ នឹងត្រូវដកចេញពីចំនួនសរុបរបស់អ្នក។",
  "ID DISTRIBUTION & INVESTMENT Co., Ltd. may update these terms at any time.": "ID DISTRIBUTION & INVESTMENT Co., Ltd. អាចកែប្រែលក្ខខណ្ឌទាំងនេះនៅពេលណាមួយ។",
  "Questions? Our online team is happy to help.": "មានសំណួរ? ក្រុមការងារអនឡាញរបស់យើងរីករាយជួយអ្នក។",
  "Chat on Telegram": "ជជែកតាម Telegram",
  "Phnom Penh: within 1–2 working days.": "ភ្នំពេញ៖ ក្នុងរយៈពេល ១–២ ថ្ងៃធ្វើការ។",
  "Provinces: within 2–3 working days.": "តាមខេត្ត៖ ក្នុងរយៈពេល ២–៣ ថ្ងៃធ្វើការ។",
  "Delivery fees may vary depending on the customer's location.": "តម្លៃដឹកជញ្ជូនអាចប្រែប្រួលទៅតាមទីតាំងរបស់អតិថិជន។",
  "Orders will be processed upon payment and customer confirmation.": "ការបញ្ជាទិញនឹងត្រូវដំណើរការបន្ទាប់ពីការទូទាត់ និងការបញ្ជាក់ពីអតិថិជន។",
  "Delivery may be delayed during public holidays or promotional periods.": "ការដឹកជញ្ជូនអាចយឺតយ៉ាវក្នុងអំឡុងថ្ងៃបុណ្យ ឬរយៈពេលប្រូម៉ូសិន។",
  "Payment is accepted via ABA, KHQR or bank transfer.": "យើងទទួលការទូទាត់តាម ABA, KHQR ឬការផ្ទេរប្រាក់តាមធនាគារ។",
  "Full payment is required before delivery.": "ត្រូវទូទាត់ប្រាក់ពេញលេញមុនពេលដឹកជញ្ជូន។",
  "Customers must provide proof of payment to confirm their orders.": "អតិថិជនត្រូវផ្ញើភស្តុតាងនៃការទូទាត់ ដើម្បីបញ្ជាក់ការបញ្ជាទិញ។",
  "All prices are quoted in USD.": "តម្លៃទាំងអស់គិតជាដុល្លារអាមេរិក (USD)។",
  "Sale & Promotional Items": "ទំនិញបញ្ចុះតម្លៃ និងប្រូម៉ូសិន",
  "All discounted, promotional and clearance items are considered final sale.": "ទំនិញបញ្ចុះតម្លៃ ប្រូម៉ូសិន និងទំនិញជម្រះស្តុកទាំងអស់ ត្រូវចាត់ទុកថាជាការលក់ចុងក្រោយ។",
  "No returns, exchanges or refunds are accepted for change of mind or incorrect size selection.": "មិនទទួលការប្រគល់វិញ ការប្តូរ ឬការសងប្រាក់វិញ ដោយសារការប្តូរចិត្ត ឬការជ្រើសរើសទំហំខុសឡើយ។",
  "Full-Price Items": "ទំនិញតម្លៃពេញ",
  "Exchanges are permitted within 7 days from the date of receiving the product.": "អាចប្តូរបានក្នុងរយៈពេល ៧ ថ្ងៃ គិតពីថ្ងៃទទួលបានផលិតផល។",
  "Customers may exchange for the same SKU in a different size, subject to stock availability.": "អតិថិជនអាចប្តូរយក SKU ដដែលក្នុងទំហំផ្សេង អាស្រ័យលើស្តុកដែលមាន។",
  "If the same SKU is unavailable, customers may exchange for another product of equal or higher value based on the original purchase price.": "ប្រសិនបើ SKU ដដែលអស់ពីស្តុក អតិថិជនអាចប្តូរយកផលិតផលផ្សេងដែលមានតម្លៃស្មើ ឬខ្ពស់ជាង ដោយផ្អែកលើតម្លៃទិញដើម។",
  "Customers must pay the price difference when exchanging for a higher-priced product.": "អតិថិជនត្រូវបង់ប្រាក់លម្អៀង នៅពេលប្តូរយកផលិតផលដែលមានតម្លៃខ្ពស់ជាង។",
  "Exchanges for lower-priced products are not permitted.": "មិនអនុញ្ញាតឱ្យប្តូរយកផលិតផលដែលមានតម្លៃទាបជាងឡើយ។",
  "No cash refunds are provided for standard exchanges.": "មិនមានការសងប្រាក់សុទ្ធវិញសម្រាប់ការប្តូរទំនិញធម្មតាឡើយ។",
  "Exchange Conditions": "លក្ខខណ្ឌនៃការប្តូរ",
  "Products must be unused, unworn, unwashed and undamaged.": "ផលិតផលត្រូវតែមិនទាន់ប្រើ មិនទាន់ពាក់ មិនទាន់បោកគក់ និងមិនខូចខាត។",
  "All original tags, labels and packaging must remain intact.": "ស្លាក ផ្លាក និងកញ្ចប់ដើមទាំងអស់ ត្រូវតែនៅដដែល។",
  "Original receipt or proof of purchase is required.": "ត្រូវមានវិក្កយបត្រដើម ឬភស្តុតាងនៃការទិញ។",
  "All delivery fees for standard exchanges shall be borne by the customer.": "ថ្លៃដឹកជញ្ជូនទាំងអស់សម្រាប់ការប្តូរទំនិញធម្មតា ត្រូវជាបន្ទុករបស់អតិថិជន។",
  "All exchanges are subject to stock availability.": "ការប្តូរទាំងអស់អាស្រ័យលើស្តុកដែលមាន។",
  "The above restrictions do not affect customers' applicable rights regarding defective or incorrectly delivered products.": "ការរឹតបន្តឹងខាងលើ មិនប៉ះពាល់ដល់សិទ្ធិរបស់អតិថិជនចំពោះផលិតផលដែលខូច ឬដឹកជញ្ជូនខុសឡើយ។",
  "Select your preferred product, size, colour and quantity.": "ជ្រើសរើសផលិតផល ទំហំ ពណ៌ និងចំនួនដែលអ្នកចង់បាន។",
  "Contact our online sales team to confirm stock availability.": "ទាក់ទងក្រុមលក់អនឡាញរបស់យើង ដើម្បីបញ្ជាក់ស្តុក។",
  "Provide your name, contact number and delivery address.": "ផ្តល់ឈ្មោះ លេខទំនាក់ទំនង និងអាសយដ្ឋានដឹកជញ្ជូនរបស់អ្នក។",
  "Confirm your order details and total payment amount.": "បញ្ជាក់ព័ត៌មានការបញ្ជាទិញ និងចំនួនទឹកប្រាក់សរុបដែលត្រូវបង់។",
  "Complete payment and submit proof of payment.": "បង់ប្រាក់ និងផ្ញើភស្តុតាងនៃការទូទាត់។",
  "Our online sales team will send photos of the actual products to you for final confirmation before dispatch.": "ក្រុមលក់អនឡាញរបស់យើងនឹងផ្ញើរូបថតផលិតផលពិតមកអ្នក ដើម្បីបញ្ជាក់ជាចុងក្រោយមុនពេលបញ្ចេញទំនិញ។",
  "Once you confirm, the products will be packed and dispatched.": "បន្ទាប់ពីអ្នកបញ្ជាក់ ផលិតផលនឹងត្រូវវេចខ្ចប់ និងបញ្ចេញដឹកជញ្ជូន។",
  "Receive delivery confirmation and tracking information, where available.": "ទទួលការបញ្ជាក់ការដឹកជញ្ជូន និងព័ត៌មានតាមដានកញ្ចប់ (បើមាន)។",
  "Important Notice": "សេចក្តីជូនដំណឹងសំខាន់",
  "By placing an order, customers acknowledge and agree to the above terms and conditions.": "តាមរយៈការបញ្ជាទិញ អតិថិជនទទួលស្គាល់ និងយល់ព្រមលើលក្ខខណ្ឌខាងលើ។",
  "Thank you for shopping with Nike & Under Armour Cambodia.": "សូមអរគុណសម្រាប់ការទិញទំនិញជាមួយ Nike & Under Armour Cambodia។",
  "is a locally registered Cambodian company established in 2022 and an official distributor of Nike and Under Armour in Cambodia.": "គឺជាក្រុមហ៊ុនកម្ពុជាដែលបានចុះបញ្ជីស្របច្បាប់ បង្កើតឡើងក្នុងឆ្នាំ ២០២២ និងជាអ្នកចែកចាយផ្លូវការរបស់ Nike និង Under Armour នៅកម្ពុជា។",
  "We are committed to bringing world-class sportswear, footwear and accessories to Cambodian customers. All our products are 100% authentic, officially imported through authorized distribution channels, ensuring quality, authenticity and customer confidence.": "យើងប្តេជ្ញានាំយកសម្លៀកបំពាក់កីឡា ស្បែកជើង និងគ្រឿងប្រដាប់ប្រដាកម្រិតពិភពលោក មកជូនអតិថិជនកម្ពុជា។ ផលិតផលរបស់យើងទាំងអស់ពិតប្រាកដ ១០០% នាំចូលជាផ្លូវការតាមបណ្តាញចែកចាយដែលមានការអនុញ្ញាត ធានាបាននូវគុណភាព ភាពពិតប្រាកដ និងទំនុកចិត្តរបស់អតិថិជន។",
  "Our mission is to inspire an active and healthy lifestyle by providing genuine international brands, exceptional customer service and a reliable shopping experience, both online and in-store.": "បេសកកម្មរបស់យើងគឺជំរុញរបៀបរស់នៅសកម្ម និងមានសុខភាពល្អ តាមរយៈការផ្តល់ម៉ាកអន្តរជាតិពិតប្រាកដ សេវាអតិថិជនដ៏ល្អឥតខ្ចោះ និងបទពិសោធន៍ទិញទំនិញដែលអាចទុកចិត្តបាន ទាំងតាមអនឡាញ និងនៅហាង។",
  "When you shop with us, you are not only choosing genuine international brands but also supporting a Cambodian business, creating local employment opportunities and contributing to the growth of our local economy.": "នៅពេលអ្នកទិញទំនិញជាមួយយើង អ្នកមិនត្រឹមតែជ្រើសរើសម៉ាកអន្តរជាតិពិតប្រាកដប៉ុណ្ណោះទេ ប៉ុន្តែថែមទាំងគាំទ្រអាជីវកម្មកម្ពុជា បង្កើតឱកាសការងារក្នុងស្រុក និងចូលរួមចំណែកក្នុងកំណើនសេដ្ឋកិច្ចក្នុងស្រុករបស់យើងផងដែរ។",
  "We sincerely appreciate your trust and support. Together, let's build a stronger Cambodian business community.": "យើងសូមថ្លែងអំណរគុណយ៉ាងជ្រាលជ្រៅចំពោះការទុកចិត្ត និងការគាំទ្ររបស់អ្នក។ ចូរយើងរួមគ្នាកសាងសហគមន៍អាជីវកម្មកម្ពុជាឱ្យកាន់តែរឹងមាំ។",
  "Contact Us": "ទំនាក់ទំនងយើង",
  "Telegram Group": "ក្រុម Telegram",
  "Phone": "ទូរស័ព្ទ",
  "Get In Touch": "ទាក់ទងមកយើង",
  "Need Help": "ត្រូវការជំនួយ",
  "Email": "អ៊ីមែល",
  "Read Our Story ›": "អានរឿងរបស់យើង ›",
  "Why Shop With Us?": "ហេតុអ្វីទិញជាមួយយើង?",
  "Authentic Products. Trusted Distributor. Proudly Cambodian.": "ផលិតផលពិតប្រាកដ។ អ្នកចែកចាយដែលអាចទុកចិត្តបាន។ មោទនភាពជាកម្ពុជា។",
  "100% Authentic Products": "ផលិតផលពិត ១០០%",
  "Genuine Nike and Under Armour products.": "ផលិតផល Nike និង Under Armour ពិតប្រាកដ។",
  "Official Distributor": "អ្នកចែកចាយផ្លូវការ",
  "Products imported through authorized distribution channels.": "ផលិតផលនាំចូលតាមបណ្តាញចែកចាយដែលមានការអនុញ្ញាត។",
  "Registered Cambodian Company": "ក្រុមហ៊ុនកម្ពុជាដែលបានចុះបញ្ជី",
  "Established in 2022.": "បង្កើតឡើងក្នុងឆ្នាំ ២០២២។",
  "Shop With Confidence": "ទិញទំនិញដោយទំនុកចិត្ត",
  "Secure payments and reliable customer service.": "ការទូទាត់មានសុវត្ថិភាព និងសេវាអតិថិជនដែលអាចទុកចិត្តបាន។",
  "Support Local Business": "គាំទ្រអាជីវកម្មក្នុងស្រុក",
  "Your purchase contributes to local employment and Cambodia's economic growth.": "ការទិញរបស់អ្នកជួយបង្កើតការងារក្នុងស្រុក និងកំណើនសេដ្ឋកិច្ចកម្ពុជា។",
  "Shop Authentic. Support Local.": "ទិញផលិតផលពិត។ គាំទ្រផលិតផលក្នុងស្រុក។",
  "Global Brands. Local Commitment. Authentic Experiences.": "ម៉ាកល្បីលើពិភពលោក។ ការប្តេជ្ញាក្នុងស្រុក។ បទពិសោធន៍ពិតប្រាកដ។",
  "Established": "បង្កើតឡើង",
  "Authentic": "ពិតប្រាកដ",
  "Nike & Under Armour distributor": "អ្នកចែកចាយ Nike និង Under Armour",
  "Official": "ផ្លូវការ",
  "Return, Exchange & Refund": "ការប្តូរ និងការសងប្រាក់វិញ",
  "Pay by ABA, KHQR or bank transfer": "បង់តាម ABA, KHQR ឬផ្ទេរតាមធនាគារ",
  "ABA / KHQR / Bank Transfer": "ABA / KHQR / ផ្ទេរតាមធនាគារ",
  "Full payment before delivery. Send us the payment receipt to confirm your order.": "បង់ប្រាក់គ្រប់ចំនួនមុនពេលដឹកជញ្ជូន។ ផ្ញើបង្កាន់ដៃបង់ប្រាក់មកយើង ដើម្បីបញ្ជាក់ការកម្មង់។",
  "Get Directions": "មើលផ្លូវ",
  "Ask for Directions": "សួរផ្លូវ",
  "Shop All Deals": "មើលប្រូម៉ូសិនទាំងអស់",
  "See all ›": "មើលទាំងអស់ ›",
  "Best Sellers": "លក់ដាច់ជាងគេ",
  "All Products": "ទំនិញទាំងអស់",
  "Sale": "បញ្ចុះតម្លៃ",
  "About Us": "អំពីយើង",
  "Product Details": "ព័ត៌មានលម្អិតទំនិញ",
  "Size & Fit": "ទំហំ និងការពាក់",
  "Specs & Care": "លក្ខណៈ និងការថែទាំ",
  "Reviews": "មតិអតិថិជន",
  "Q&A": "សំណួរ និងចម្លើយ",
  "Ask about sizing": "សួរអំពីទំហំ",
  "Send us your review": "ផ្ញើមតិរបស់អ្នក",
  "Ask a question": "សួរសំណួរ",
  "No questions yet.": "មិនទាន់មានសំណួរនៅឡើយ។",
  "Details coming soon.": "ព័ត៌មានលម្អិតនឹងមានឆាប់ៗ។",
  "Not sure about your size? Message us on Telegram and we'll help you choose.": "មិនប្រាកដអំពីទំហំ? ផ្ញើសារមកយើងតាម Telegram យើងនឹងជួយអ្នកជ្រើសរើស។",
  "No reviews yet. Bought this item? We'd love to hear what you think.": "មិនទាន់មានមតិនៅឡើយ។ បានទិញទំនិញនេះ? យើងចង់ដឹងពីមតិរបស់អ្នក។",
  "Product code": "លេខកូដទំនិញ",
  "Choose an option to see the product code": "ជ្រើសរើសជម្រើស ដើម្បីមើលលេខកូដទំនិញ",
  "Add to Bag": "ដាក់ក្នុងកាបូប",
  "♡  Save to Wishlist": "♡  រក្សាទុក",
  "♥  Saved": "♥  បានរក្សាទុក",
  "Description": "ការពិពណ៌នា",
  "Details": "ព័ត៌មានលម្អិត",
  "Delivery & Payment": "ការដឹកជញ្ជូន និងការទូទាត់",
  "You May Also Like": "អ្នកប្រហែលជាចូលចិត្ត",
  "Brand": "ម៉ាក",
  "Sport": "កីឡា",
  "Type": "ប្រភេទ",
  "For": "សម្រាប់",
  "Style code": "លេខកូដ",
  "Cash on delivery or bank transfer": "បង់ប្រាក់ពេលទទួលទំនិញ ឬផ្ទេរតាមធនាគារ",
  "Order confirmed with you on Telegram": "យើងបញ្ជាក់ការកម្មង់ជាមួយអ្នកតាម Telegram",
  "Official NIKE · Under Armour · On distributor": "អ្នកចែកចាយផ្លូវការ NIKE · Under Armour · On",
  "Less": "តិច",
  "More": "ច្រើន",
  "On sale": "បញ្ចុះតម្លៃ",
  "New": "ថ្មី",
  "Brands": "ម៉ាក",
  "All Unisex": "យូនីសិចទាំងអស់",
  "New Arrival": "ទំនិញថ្មី",
  "Accessories & Equipment": "គ្រឿងបន្លាស់ និងឧបករណ៍",
  "Shop By Type": "ទិញតាមប្រភេទ",
  "Shop By Sport": "ទិញតាមកីឡា",
  "All New Arrivals": "ទំនិញថ្មីទាំងអស់",
  "All Men": "បុរសទាំងអស់",
  "All Women": "នារីទាំងអស់",
  "New Shoes": "ស្បែកជើងថ្មី",
  "New Clothing": "សម្លៀកបំពាក់ថ្មី",
  "New Accessories & Equipment": "គ្រឿងបន្លាស់ និងឧបករណ៍ថ្មី",
  "Help": "ជំនួយ",
  "Search": "ស្វែងរក",
  "Search products": "ស្វែងរកទំនិញ",
  "Saved items": "ទំនិញដែលបានរក្សាទុក",
  "Clear": "សម្អាត",
  "No products match your search.": "រកមិនឃើញទំនិញដែលត្រូវនឹងការស្វែងរក។",
  "Tap ♡ on a product to save it here.": "ចុច ♡ លើទំនិញ ដើម្បីរក្សាទុកនៅទីនេះ។",
  "Save this item": "រក្សាទុកទំនិញនេះ",
  "Your cart is empty": "កន្ត្រករបស់អ្នកទទេ",
  "New Arrivals": "ទំនិញមកដល់ថ្មី",
  "What our customers say": "មតិរបស់អតិថិជន",
  "Log In": "ចូលគណនី",
  "My account": "គណនីរបស់ខ្ញុំ",
  "Log in as member": "ចូលជាសមាជិក",
  "Log in with Telegram": "ចូលតាម Telegram",
  "Shop Now": "ទិញឥឡូវនេះ",
  "You're logged in with your Telegram account. Your name fills in at checkout, and order updates come to you in this chat.": "អ្នកបានចូលដោយប្រើគណនី Telegram របស់អ្នក។ ឈ្មោះរបស់អ្នកនឹងបំពេញដោយស្វ័យប្រវត្តិពេលកម្មង់ ហើយព័ត៌មានការកម្មង់នឹងផ្ញើមកអ្នកក្នុង chat នេះ។",
  "Members log in with Telegram. Open the shop in our Telegram bot and you're logged in automatically: no password needed.": "សមាជិកចូលដោយប្រើ Telegram។ បើកហាងក្នុង Telegram bot របស់យើង ហើយអ្នកនឹងចូលដោយស្វ័យប្រវត្តិ ដោយមិនចាំបាច់មានពាក្យសម្ងាត់។",
  "Limited-time prices · while stock lasts": "តម្លៃពិសេសមានរយៈពេលកំណត់ · ក្នុងពេលស្តុកនៅមាន",
  "Browse all products": "មើលផលិតផលទាំងអស់",
  "Filter by brand": "ច្រោះតាមម៉ាក",
  "No products here yet.": "មិនទាន់មានទំនិញនៅទីនេះទេ។",
  "The product list couldn't load. Close the shop and open it again.": "មិនអាចផ្ទុកបញ្ជីទំនិញបានទេ។ សូមបិទហាង ហើយបើកម្តងទៀត។",
  "Related products": "ទំនិញពាក់ព័ន្ធ",
  "Sold out": "អស់ពីស្តុក",
  "Used": "មួយទឹក",
  "♻️ Second hand": "♻️ មួយទឹក",
  "Promotion": "ប្រូម៉ូសិន",
  "Shop now": "ទិញឥឡូវនេះ",
  "Shop now ›": "ទិញឥឡូវនេះ ›",
  "About us": "អំពីយើង",
  "Contact and shop details": "ទំនាក់ទំនង និងព័ត៌មានហាង",
  "Call us": "ទូរស័ព្ទមកយើង",
  "Visit our page": "មើលទំព័ររបស់យើង",
  "Find us": "ទីតាំងហាង",
  "Find us · Open in Google Maps ›": "ទីតាំងហាង · បើកក្នុង Google Maps ›",
  "Opening hours": "ម៉ោងបើក",
  "Mon – Sat · 8:00 – 17:00": "ច័ន្ទ – សៅរ៍ · 8:00 – 17:00",
  "Fashion for women, men & kids": "ម៉ូដសម្រាប់នារី បុរស និងកុមារ",
  "Clothing": "សម្លៀកបំពាក់",
  "Everyone": "ទាំងអស់គ្នា",
  "Contact us": "ទំនាក់ទំនងយើង",
  "Nike, UA and On distributor in Cambodia": "អ្នកចែកចាយ Nike, UA និង On នៅកម្ពុជា",
  "Sports apparel, footwear & equipment": "សម្លៀកបំពាក់ ស្បែកជើង និងឧបករណ៍កីឡា",
  "Basketball": "បាល់បោះ",
  "Football/Soccer": "បាល់ទាត់",
  "Golf": "វាយកូនហ្គោល",
  "Men's Training": "ហ្វឹកហាត់បុរស",
  "Women's Training": "ហ្វឹកហាត់នារី",
  "Training": "ហ្វឹកហាត់",
  "Running": "រត់",
  "Sportswear": "សម្លៀកបំពាក់កីឡា",
  "Young Athletes": "កីឡាករវ័យក្មេង",
  "Apparel": "សម្លៀកបំពាក់",
  "Footwear": "ស្បែកជើង",
  "Equipment": "ឧបករណ៍",
  "Payment": "ការទូទាត់",
  "How to order": "របៀបកម្មង់",
  "Unisex": "សម្រាប់ទាំងប្រុសទាំងស្រី",
  "Size": "ទំហំ",
  "Women": "នារី",
  "Men": "បុរស",
  "Kids": "កុមារ",
  "Shoes": "ស្បែកជើង",
  "Bags": "កាបូប",
  "Accessories": "គ្រឿងលម្អ",
  "Previous photo": "រូបមុន",
  "Next photo": "រូបបន្ទាប់",
  "Choose an option to see the part number": "សូមជ្រើសរើសជម្រើស ដើម្បីមើលលេខកូដ",
  "Added to cart · View order ›": "បានដាក់ក្នុងកន្ត្រក · មើលការកម្មង់ ›",
  "Back to shop": "ត្រឡប់ទៅហាង",
  "You're viewing the shop outside Telegram. Orders can only be placed from inside the bot.": "អ្នកកំពុងមើលហាងនៅក្រៅ Telegram។",
  // Order summary
  "Order summary": "សង្ខេបការកម្មង់",
  "Total items": "ទំនិញសរុប",
  "⊕ Add more items": "⊕ បន្ថែមទំនិញ",
  "Add one": "បន្ថែមមួយ",
  "Remove one": "ដកមួយ",
  "Customer details": "ព័ត៌មានអតិថិជន",
  "Name *": "ឈ្មោះ *",
  "Phone number *": "លេខទូរស័ព្ទ *",
  "Email (optional)": "អ៊ីមែល (មិនចាំបាច់)",
  "Note / remark": "កំណត់សម្គាល់",
  "Address *": "អាសយដ្ឋាន *",
  "Delivery location": "ទីតាំងដឹកជញ្ជូន",
  "⊕ Add location": "⊕ បន្ថែមទីតាំង",
  "Change": "ប្តូរ",
  "Delivery option": "ជម្រើសដឹកជញ្ជូន",
  "Payment method": "វិធីបង់ប្រាក់",
  "Payment summary": "សង្ខេបការបង់ប្រាក់",
  "Grand total": "សរុបរួម",
  "Items": "ទំនិញ",
  "Total": "សរុប",
  "Delivery": "ថ្លៃដឹកជញ្ជូន",
  "We\u2019ll confirm": "យើងនឹងបញ្ជាក់",
  "Phnom Penh": "ភ្នំពេញ",
  "Delivery inside Phnom Penh": "ដឹកជញ្ជូនក្នុងភ្នំពេញ",
  "Province": "ខេត្ត",
  "Fee depends on the province": "ថ្លៃដឹកអាស្រ័យលើខេត្ត",
  "Depends on province": "អាស្រ័យលើខេត្ត",
  "Choose your province": "ជ្រើសរើសខេត្តរបស់អ្នក",
  "Choose your province…": "ជ្រើសរើសខេត្តរបស់អ្នក…",
  "We'll confirm the delivery fee after checking your address or map pin.": "យើងនឹងបញ្ជាក់ថ្លៃដឹកជញ្ជូន បន្ទាប់ពីពិនិត្យអាសយដ្ឋាន ឬទីតាំងរបស់អ្នក។",
  "Delivery fee depends on your location. We'll confirm it after checking your address or map pin.": "ថ្លៃដឹកជញ្ជូនអាស្រ័យលើទីតាំងរបស់អ្នក។ យើងនឹងបញ្ជាក់ បន្ទាប់ពីពិនិត្យអាសយដ្ឋាន ឬទីតាំងរបស់អ្នក។",
  "Bank Transfer": "ផ្ទេរតាមធនាគារ",
  "Pay to our bank account, then send the receipt": "បង់ចូលគណនីធនាគាររបស់យើង រួចផ្ញើបង្កាន់ដៃ",
  "Cash on Delivery": "បង់ប្រាក់ពេលទទួលទំនិញ",
  "Pay in cash when your order arrives": "បង់សាច់ប្រាក់ ពេលទំនិញមកដល់",
  "Card in Telegram": "កាតក្នុង Telegram",
  "Pay securely by card inside Telegram": "បង់ដោយកាត ដោយសុវត្ថិភាពក្នុង Telegram",
  "We send the bank details in chat": "យើងនឹងផ្ញើព័ត៌មានធនាគារក្នុងឆាត",
  "Copy": "ចម្លង",
  "Copied ✓": "បានចម្លង ✓",
  "Please enter your name.": "សូមបញ្ចូលឈ្មោះរបស់អ្នក។",
  "Please enter a phone number we can call, for example +855 12 345 678.": "សូមបញ្ចូលលេខទូរស័ព្ទដែលយើងអាចហៅបាន ឧទាហរណ៍ +855 12 345 678។",
  "That email address doesn't look right. Fix it or leave it empty.": "អ៊ីមែលនេះមិនត្រឹមត្រូវ។ សូមកែ ឬទុកឲ្យទទេ។",
  "Please enter your delivery address or add your location on the map.": "សូមបញ្ចូលអាសយដ្ឋាន ឬបន្ថែមទីតាំងលើផែនទី។",
  "Please choose your province for delivery.": "សូមជ្រើសរើសខេត្តសម្រាប់ការដឹកជញ្ជូន។",
  "Sending your order…": "កំពុងផ្ញើការកម្មង់…",
  "No connection. Check your internet and try again.": "គ្មានអ៊ីនធឺណិត។ សូមពិនិត្យ ហើយព្យាយាមម្តងទៀត។",
  "We couldn't take your order right now. Please try again.": "ពេលនេះយើងមិនអាចទទួលការកម្មង់បានទេ។ សូមព្យាយាមម្តងទៀត។",
  "Preview only: this order was not sent. Open the shop from your Telegram bot to place real orders.": "នេះជាការមើលសាកល្បងប៉ុណ្ណោះ៖ ការកម្មង់មិនត្រូវបានផ្ញើទេ។",
  // Location window
  "Location": "ទីតាំង",
  "Delivery address": "អាសយដ្ឋានដឹកជញ្ជូន",
  "🔍 Search a place or street": "🔍 ស្វែងរកទីកន្លែង ឬផ្លូវ",
  "Tap the map to place the pin": "ចុចលើផែនទី ដើម្បីដាក់ទីតាំង",
  "◎ Use my location": "◎ ប្រើទីតាំងរបស់ខ្ញុំ",
  "Save as": "រក្សាទុកជា",
  "Label (e.g. Home, Work, Mom's house)": "ឈ្មោះ (ឧ. ផ្ទះ, កន្លែងធ្វើការ)",
  "Save": "រក្សាទុក",
  "Home": "ផ្ទះ",
  "Work": "កន្លែងធ្វើការ",
  "Close": "បិទ",
  "Back": "ត្រឡប់",
  "The map couldn't load. Check your connection and try again.": "មិនអាចបើកផែនទីបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។",
  "No places found. Try another name, or tap the map.": "រកមិនឃើញទីកន្លែងទេ។ សូមសាកឈ្មោះផ្សេង ឬចុចលើផែនទី។",
  "Search isn't available right now. Tap the map to place the pin.": "មិនអាចស្វែងរកបានពេលនេះទេ។ សូមចុចលើផែនទី។",
  "Your phone didn't share a location. Tap the map instead.": "ទូរស័ព្ទរបស់អ្នកមិនបានចែករំលែកទីតាំងទេ។ សូមចុចលើផែនទីជំនួសវិញ។",
  "Location access was blocked. Tap the map to place the pin instead.": "ការចូលប្រើទីតាំងត្រូវបានបិទ។ សូមចុចលើផែនទីជំនួសវិញ។",
  "Tap the map to place the pin first.": "សូមចុចលើផែនទី ដើម្បីដាក់ទីតាំងជាមុនសិន។",
  // Provinces
  "Banteay Meanchey": "បន្ទាយមានជ័យ", "Battambang": "បាត់ដំបង", "Kampong Cham": "កំពង់ចាម", "Kampong Chhnang": "កំពង់ឆ្នាំង",
  "Kampong Speu": "កំពង់ស្ពឺ", "Kampong Thom": "កំពង់ធំ", "Kampot": "កំពត", "Kandal": "កណ្តាល", "Kep": "កែប", "Koh Kong": "កោះកុង",
  "Kratie": "ក្រចេះ", "Mondulkiri": "មណ្ឌលគិរី", "Oddar Meanchey": "ឧត្តរមានជ័យ", "Pailin": "ប៉ៃលិន", "Preah Sihanouk": "ព្រះសីហនុ",
  "Preah Vihear": "ព្រះវិហារ", "Prey Veng": "ព្រៃវែង", "Pursat": "ពោធិ៍សាត់", "Ratanakiri": "រតនគិរី", "Siem Reap": "សៀមរាប",
  "Stung Treng": "ស្ទឹងត្រែង", "Svay Rieng": "ស្វាយរៀង", "Takeo": "តាកែវ", "Tbong Khmum": "ត្បូងឃ្មុំ"
};
const tr = s => KM[s] || null;
const RULES = [
  [/^Welcome, (.*)$/, m => `សូមស្វាគមន៍ ${m[1]}`],
  [/^Hi, (.*)$/, m => `សួស្តី ${m[1]}`],
  [/^⭐ Member (\d+)% \(full-price items\)$/, m => `⭐ សមាជិក ${m[1]}% (ទំនិញតម្លៃពេញ)`],
  [/^Spend (.+) more to become a member\.$/, m => `ទិញបន្ថែម ${m[1]} ទៀត ដើម្បីក្លាយជាសមាជិក។`],
  [/^of (\$[\d.,]+)$/, m => `នៃ ${m[1]}`],
  [/^No\. (\d+)$/, m => `លេខ ${m[1]}`],
  [/^(\d+)% OFF FULL PRICE$/, m => `បញ្ចុះ ${m[1]}% លើតម្លៃពេញ`],
  [/^\$(\d+) TO UNLOCK$/, m => `ទិញ $${m[1]} ដើម្បីបើក`],
  [/^(\d+)% off$/, m => `បញ្ចុះ ${m[1]}%`],
  [/^You're a member\. Enjoy (\d+)% off full-price items\.$/, m => `អ្នកជាសមាជិកហើយ។ ទទួលបានការបញ្ចុះ ${m[1]}% លើទំនិញតម្លៃពេញ។`],
  [/^⭐ Your (\d+)% member discount is applied automatically to full-price items when you order in Telegram\.$/, m => `⭐ ការបញ្ចុះតម្លៃសមាជិក ${m[1]}% ត្រូវបានអនុវត្តដោយស្វ័យប្រវត្តិលើទំនិញតម្លៃពេញ នៅពេលអ្នកកម្មង់ក្នុង Telegram។`],
  [/^Call or Telegram us: (.+)$/, m => "ទូរស័ព្ទ ឬ Telegram មកយើង៖ " + m[1]],
  [/^Save (\$[\d.,]+) · (\d+)% off$/, m => "សន្សំ " + m[1] + " · បញ្ចុះ " + m[2] + "%"],
  [/^Save (\$[\d.,]+)$/, m => "សន្សំ " + m[1]],
  [/^Just (\$[\d.,]+)$/, m => "ត្រឹមតែ " + m[1]],
  [/^© (\d{4}) by (.+)\. All rights reserved\.$/, m => "© " + m[1] + " " + m[2] + "។ រក្សាសិទ្ធិគ្រប់យ៉ាង។"],
  [/^Tel: (.+)$/, m => "ទូរស័ព្ទ៖ " + m[1]],
  [/^Email: (.+)$/, m => "អ៊ីមែល៖ " + m[1]],
  [/^View Bag \((\d+)\)$/, m => "មើលកាបូប (" + m[1] + ")"],
  [/^Cart, (\d+) items?$/, m => "កាបូប · ទំនិញ " + m[1]],
  [/^Chat with (.+) on Telegram$/, m => "ជជែកជាមួយ " + m[1] + " តាម Telegram"],
  [/^(\d+) Items?$/, m => "ទំនិញ " + m[1]],
  [/^(\d+) Colours?$/, m => m[1] + " ពណ៌"],
  [/^We recommend size (.+)$/, m => "យើងណែនាំទំហំ " + m[1]],
  [/^Select size (.+)$/, m => "ជ្រើសរើសទំហំ " + m[1]],
  [/^Photo (\d+)$/, m => "រូប " + m[1]],
  [/^(.+) — discover the latest gear from NIKE, Under Armour and On\.$/, m => (tr(m[1]) || m[1]) + " — ស្វែងរកសម្ភារៈថ្មីៗពី NIKE, Under Armour និង On។"],
  [/^Add to cart · (.+)$/, m => "ដាក់ក្នុងកន្ត្រក · " + m[1]],
  [/^View order · (.+)$/, m => "មើលការកម្មង់ · " + m[1]],
  [/^Place Order · (.+?)( \+ delivery)?$/i, m => "កម្មង់ · " + m[1] + (m[2] ? " + ថ្លៃដឹក" : "")],
  [/^Part No\. (.+)$/, m => "លេខកូដ " + m[1]],
  [/^Part Number: (.+)$/, m => "លេខកូដ៖ " + m[1]],
  [/^Subtotal \((.+)\)$/, m => "សរុបរង (" + m[1] + ")"],
  [/^Delivery \((.+)\)$/, m => "ថ្លៃដឹកជញ្ជូន (" + (km(m[1]) || m[1]) + ")"],
  [/^Province: (.+)$/, m => "ខេត្ត៖ " + (tr(m[1]) || m[1])],
  [/^(Telegram|Facebook) · (.+)$/, m => m[1] + " · " + (tr(m[2]) || m[2])],
  [/^Save (\$[\d.,]+)$/, m => "សន្សំ " + m[1]],
  [/^♻️ Second hand · (.+)$/, m => "♻️ មួយទឹក · " + m[1]],
  [/^Please choose (.+)\.$/, m => "សូមជ្រើសរើស " + m[1] + "។"],
  [/^Thank you, (.+)!$/, m => "សូមអរគុណ " + m[1] + "!"],
  [/^(Order #\d+ · .+?)( \+ delivery)?$/, m => m[1].replace("Order", "ការកម្មង់") + (m[2] ? " + ថ្លៃដឹក" : "")],
  [/^We'll call you on (.+) to confirm the delivery fee and the final total to transfer to the account below \(reference #(\d+)\)\.$/,
    m => "យើងនឹងទូរស័ព្ទទៅលេខ " + m[1] + " ដើម្បីបញ្ជាក់ថ្លៃដឹកជញ្ជូន និងចំនួនសរុបដែលត្រូវផ្ទេរទៅគណនីខាងក្រោម (លេខយោង #" + m[2] + ")។"],
  [/^We'll call you on (.+) to confirm the delivery fee for your location\.$/, m => "យើងនឹងទូរស័ព្ទទៅលេខ " + m[1] + " ដើម្បីបញ្ជាក់ថ្លៃដឹកជញ្ជូនតាមទីតាំងរបស់អ្នក។"],
  [/^We'll call you on (.+) to confirm your delivery\.$/, m => "យើងនឹងទូរស័ព្ទទៅលេខ " + m[1] + " ដើម្បីបញ្ជាក់ការដឹកជញ្ជូន។"],
  [/^Please transfer the total to the account below and add #(\d+) as the reference\.$/, m => "សូមផ្ទេរចំនួនសរុបទៅគណនីខាងក្រោម ហើយដាក់ #" + m[1] + " ជាលេខយោង។"],
  [/^(\$[\d.,]+) \+ delivery$/, m => m[1] + " + ថ្លៃដឹក"],
  [/^Only (\d+) left in stock$/, m => "នៅសល់តែ " + m[1] + " ក្នុងស្តុកប៉ុណ្ណោះ"],
  [/^Only (\d+) left$/, m => "នៅសល់តែ " + m[1] + " ប៉ុណ្ណោះ"],
  [/^(\d+) in stock$/, m => "មានក្នុងស្តុក " + m[1]],
  [/^★ (.+) member$/, m => "★ សមាជិក " + m[1]],
  [/^Member: (.+)$/, m => "សមាជិក៖ " + m[1]],
  [/^(Men's|Women's) (.+)$/, m => (m[1] === "Men's" ? "បុរស" : "នារី") + " · " + (tr(m[2]) || m[2])],
  [/^(Men's|Women's) · (.+)$/, m => (m[1] === "Men's" ? "បុរស" : "នារី") + " · " + (tr(m[2]) || m[2])],
  [/^Results for “(.+)”$/, m => "លទ្ធផលសម្រាប់ “" + m[1] + "”"],
  [/^Select (.+)$/, m => "ជ្រើសរើស " + (tr(m[1]) || m[1])],
  [/^Added to bag · View order ›$/, () => "បានដាក់ក្នុងកាបូប · មើលការកម្មង់ ›"],
  [/^(\d+)% off$/, m => "បញ្ចុះ " + m[1] + "%"],
  [/^Product code: (.+)$/, m => "លេខកូដទំនិញ៖ " + m[1]],
  [/^Available sizes: (.+)$/, m => "ទំហំដែលមាន៖ " + m[1]],
  [/^(\d+) reviews?$/, m => m[1] + " មតិ"],
  [/^All (.+)$/, m => "ទាំងអស់ · " + (tr(m[1]) || m[1])],
  [/^View (.+)$/, m => "មើល " + m[1]],
  [/^Add (.+)$/, m => "បន្ថែម " + m[1]]
];
function km(s){
  if (!s) return null;
  const t = s.trim(); if (!t) return null;
  let out = tr(t);
  if (!out && t.includes("\n")){ let hit = false; out = t.split("\n").map(l => { const k = km(l); if (k != null){ hit = true; return k; } return l; }).join("\n"); if (!hit) out = null; }
  if (!out){ const n = t.match(/^(#\s+|\d+[.)]\s+)(.+)$/); if (n){ const k = tr(n[2]); if (k) out = n[1] + k; } }
  if (!out) for (const [re, fn] of RULES){ const m = t.match(re); if (m){ out = fn(m); break; } }
  return out ? s.replace(t, out) : null;
}
window.shopT = s => lang === "km" ? (km(s) || s) : s;

const fl = document.createElement("link");
fl.rel = "stylesheet"; fl.href = "https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700&family=Koulen&display=swap";
document.head.appendChild(fl);
const css = document.createElement("style");
css.textContent = ".langsw{position:fixed;top:10px;right:10px;z-index:9;display:flex;padding:3px;gap:2px;border-radius:999px;background:var(--bg,#fff);border:1px solid rgba(0,0,0,.15);box-shadow:0 2px 10px rgba(0,0,0,.15)}" +
  ".langsw button{display:flex;align-items:center;gap:6px;border:0;border-radius:999px;padding:7px 12px 7px 8px;min-height:38px;background:transparent;color:var(--fg,#111);font:600 15px/1 system-ui,'Noto Sans Khmer',sans-serif;cursor:pointer}" +
  ".langsw button.on{background:#111;color:#fff}" +
  "header#top{padding-right:200px}" +
  ".langsw svg{width:26px;height:17px;border-radius:3px;flex:none;box-shadow:0 0 0 1px rgba(0,0,0,.12)}";
document.head.appendChild(css);
const FLAG_KH = '<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#032EA1"/><rect y="5" width="30" height="10" fill="#E00025"/><g fill="#fff"><rect x="7.5" y="12.6" width="15" height="1.1"/><path d="M13.6 12.6 14.3 7.6 15 6.2 15.7 7.6 16.4 12.6z"/><path d="M10.6 12.6 11.1 9 11.6 8 12.1 9 12.6 12.6z"/><path d="M17.4 12.6 17.9 9 18.4 8 18.9 9 19.4 12.6z"/><path d="M8.4 12.6 8.8 10.2 9.2 9.6 9.6 10.2 10 12.6z"/><path d="M20 12.6 20.4 10.2 20.8 9.6 21.2 10.2 21.6 12.6z"/></g></svg>';
const FLAG_EN = '<svg viewBox="0 0 60 40" aria-hidden="true" preserveAspectRatio="none"><rect width="60" height="40" fill="#012169"/><path d="M0 0 60 40M60 0 0 40" stroke="#fff" stroke-width="8"/><path d="M0 0 60 40M60 0 0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="12"/><path d="M30 0v40M0 20h60" stroke="#C8102E" stroke-width="7"/></svg>';

// Language switch (top right): ខ្មែរ | EN, the current one is dark.
function addSwitch(){
  if (document.getElementById("langBtn")) return;
  const box = document.createElement("div");
  box.id = "langBtn"; box.className = "langsw"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Language / ភាសា");
  [["km", FLAG_KH, "ខ្មែរ"], ["en", FLAG_EN, "EN"]].forEach(([code, flag, label]) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = code === lang ? "on" : ""; b.setAttribute("aria-pressed", code === lang ? "true" : "false");
    b.innerHTML = flag; b.appendChild(document.createTextNode(label));
    b.onclick = () => { if (code === lang) return; try { localStorage.setItem(KEY, code); } catch {} location.reload(); };
    box.appendChild(b);
  });
  document.body.appendChild(box);
}

if (lang !== "km"){
  document.addEventListener("DOMContentLoaded", addSwitch);
  return;
}

// Khmer needs its own font and no letter-spacing, or the vowels fall apart.
const kcss = document.createElement("style");
kcss.textContent =
  // Text: Kantumruy Pro (clean, modern Khmer). Latin letters keep Helvetica; Khmer letters fall through to Kantumruy.
  "html[lang=km]{--sans:'Kantumruy Pro','Noto Sans Khmer','Helvetica Neue',Helvetica,Arial,sans-serif;--display:'Koulen','Anton','Helvetica Neue',Arial,sans-serif}" +
  "html[lang=km] body,html[lang=km] button,html[lang=km] input,html[lang=km] textarea,html[lang=km] select{font-family:var(--sans)}" +
  "html[lang=km] *{letter-spacing:0!important}" +
  // Big headlines: Koulen, a bold Khmer display face that sits well next to Anton.
  "html[lang=km] .srowtitle,html[lang=km] .spk,html[lang=km] .spromoname,html[lang=km] .sitemname{font-family:var(--display)!important}" +
  "html[lang=km] .shelftitle,html[lang=km] .natitle,html[lang=km] .postertitle,html[lang=km] .storetitle,html[lang=km] .revtitle,html[lang=km] .srowtitle,html[lang=km] .spromoname,html[lang=km] .plpfeath,html[lang=km] .promotitle,html[lang=km] .btext strong,html[lang=km] .plptitle{line-height:1.3!important;font-weight:400!important}" +
  // Khmer stacks vowels above and below, so give text more room.
  "html[lang=km] p,html[lang=km] li,html[lang=km] .pdpfoldbody,html[lang=km] .sfhelp,html[lang=km] .sfnote,html[lang=km] .carddesc,html[lang=km] .spromosub{line-height:1.7}" +
  "html[lang=km] .hlink,html[lang=km] .megalink,html[lang=km] .pdpadd,html[lang=km] .sfgo,html[lang=km] .storetg{font-weight:600}";
document.head.appendChild(kcss);

function fixNode(n){
  if (n.nodeType === 3){
    const v = km(n.nodeValue); if (v != null && v !== n.nodeValue) n.nodeValue = v;
    return;
  }
  if (n.nodeType !== 1 || n.id === "langBtn" || n.tagName === "SCRIPT" || n.tagName === "STYLE") return;
  for (const a of ["placeholder", "aria-label", "title"]){
    const v = n.getAttribute(a); if (v){ const k = km(v); if (k != null && k !== v) n.setAttribute(a, k); }
  }
  if (n.tagName === "INPUT" || n.tagName === "TEXTAREA") return;
  for (const c of n.childNodes) fixNode(c);
}
function start(){
  addSwitch();
  fixNode(document.body);
  new MutationObserver(list => {
    for (const m of list){
      if (m.type === "characterData") fixNode(m.target);
      else if (m.type === "attributes") fixNode(m.target);
      else m.addedNodes.forEach(fixNode);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "aria-label", "title"] });
  document.title = km(document.title) || document.title;
}
document.addEventListener("DOMContentLoaded", start);

// Telegram's own bottom button and pop-ups sit outside the page, so translate them too.
const tg = window.Telegram && Telegram.WebApp;
if (tg){
  const mb = tg.MainButton;
  const sp = mb.setParams.bind(mb), st = mb.setText.bind(mb);
  mb.setParams = p => sp(p && p.text ? { ...p, text: km(p.text) || p.text } : p);
  mb.setText = t => st(km(t) || t);
  for (const f of ["showAlert", "showConfirm"]){
    if (typeof tg[f] === "function"){ const o = tg[f].bind(tg); tg[f] = (msg, cb) => o(km(msg) || msg, cb); }
  }
}
})();
