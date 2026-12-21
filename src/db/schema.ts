import {
  boolean,
  customType,
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// הסטטוסים נשמרים כטקסט ומוגדרים כאן, כדי שאפשר יהיה לשנות אותם בלי לשנות את מבנה המסד.
export const LEAD_STATUSES = ["חדש", "נוצר קשר", "הצעה נשלחה", "נסגר", "לא רלוונטי"] as const;
export const CUSTOMER_TYPES = ["חברה", "גוף ציבורי", "רשות מקומית", "לקוח פרטי"] as const;
export const CUSTOMER_SOURCES = ["ליד מהאתר", "המלצה", "מכרז", "פנייה ישירה", "אחר"] as const;
export const QUOTE_STATUSES = ["טיוטה", "נשלחה", "אושרה", "נדחתה"] as const;
export const JOB_STATUSES = ["מתוכננת", "בביצוע", "הושלמה"] as const;
export const CALL_KINDS = ["שיחת טלפון", "פגישה", "וואטסאפ", "מייל", "אחר"] as const;
// תפקידים לבחירה מרובה. נשמרים בעמודה role, מופרדים בפסיק.
export const EMPLOYEE_ROLES = ["צוללן", "סקיפר / מפעיל סירה", "רתך", "ראש צוות / מפקח צלילה"] as const;
export const EMPLOYMENT_TYPES = ["שכיר", "עצמאי / פרילנס", "קבלן משנה"] as const;
// סוגי התעודות שנמצאות במעקב תוקף. "אחר" מאפשר שם חופשי.
export const CERT_TYPES = [
  "רישיון צולל מקצועי",
  "בדיקה רפואית לצלילה",
  "עזרה ראשונה / החייאה",
  "רישיון משיט / סקיפר",
  "אחר",
] as const;

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").$type<(typeof CUSTOMER_TYPES)[number]>(),
  area: text("area"),
  address: text("address"),
  // ח.פ. או עוסק מורשה (לחשבוניות בהמשך).
  taxId: text("tax_id"),
  // המספר של הלקוח בהנהלת החשבונות (למשל במורנינג).
  accountingRef: text("accounting_ref"),
  // יתרת לקוח פתוחה מהמערכת הקודמת, בשקלים. תשמש בסיס כשייבנה מודול החיובים.
  openingBalance: numeric("opening_balance", { precision: 12, scale: 2 }),
  source: text("source").$type<(typeof CUSTOMER_SOURCES)[number]>(),
  // לקוח בארכיון לא מופיע ברשימה הרגילה, אבל נשאר עם כל ההיסטוריה שלו.
  archived: boolean("archived").notNull().default(false),
  notes: text("notes"),
  // הפעולה הבאה מול הלקוח ומתי. כשהתאריך הגיע, הלקוח נספר ב"דורשים טיפול".
  nextAction: text("next_action"),
  nextActionOn: date("next_action_on"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const contacts = pgTable(
  "contacts",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    firstName: text("first_name"),
    lastName: text("last_name"),
    // השם המלא, מחושב בשמירה משם פרטי ושם משפחה. משמש לתצוגה ולחיפוש.
    name: text("name").notNull(),
    role: text("role"),
    phone: text("phone"),
    email: text("email"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("contacts_customer_idx").on(t.customerId)],
);

export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    email: text("email"),
    message: text("message"),
    privacyConsent: boolean("privacy_consent").notNull().default(false),
    sourcePageTitle: text("source_page_title"),
    sourcePageUrl: text("source_page_url"),
    serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }),
    status: text("status").$type<(typeof LEAD_STATUSES)[number]>().notNull().default("חדש"),
    callSummary: text("call_summary"),
    nextFollowUp: date("next_follow_up"),
    customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
    // מזהה קבוע מהמקור (למשל שורה בגיליון), כדי שייבוא חוזר לא ייצור כפילויות.
    importKey: text("import_key").unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("leads_status_idx").on(t.status), index("leads_received_idx").on(t.receivedAt)],
);

export const quotes = pgTable(
  "quotes",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    leadId: integer("lead_id").references(() => leads.id, { onDelete: "set null" }),
    issuedOn: date("issued_on").notNull(),
    validUntil: date("valid_until"),
    status: text("status").$type<(typeof QUOTE_STATUSES)[number]>().notNull().default("טיוטה"),
    // שיעור המע"מ (באחוזים) נשמר בכל הצעה ברגע יצירתה, כדי ששינוי עתידי בשיעור לא ישנה הצעות קיימות.
    vatRate: numeric("vat_rate", { precision: 5, scale: 2 }).notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("quotes_customer_idx").on(t.customerId)],
);

export const quoteLines = pgTable(
  "quote_lines",
  {
    id: serial("id").primaryKey(),
    quoteId: integer("quote_id")
      .notNull()
      .references(() => quotes.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    description: text("description").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("1"),
    unit: text("unit"),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull().default("0"),
  },
  (t) => [index("quote_lines_quote_idx").on(t.quoteId)],
);

export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    quoteId: integer("quote_id").references(() => quotes.id, { onDelete: "set null" }),
    serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }),
    location: text("location"),
    status: text("status").$type<(typeof JOB_STATUSES)[number]>().notNull().default("מתוכננת"),
    startsOn: date("starts_on"),
    endsOn: date("ends_on"),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("jobs_customer_idx").on(t.customerId)],
);

// קובץ בינארי (bytea). הקבצים של העובדים נשמרים במסד עצמו, ונפתחים רק למי שמחובר.
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  // "שם פרטי שם משפחה", מחושב בשמירה. משמש לתצוגה ולמיון.
  fullName: text("full_name").notNull(),
  role: text("role"),
  employmentType: text("employment_type").$type<(typeof EMPLOYMENT_TYPES)[number]>(),
  idNumber: text("id_number"),
  birthDate: date("birth_date"),
  phone: text("phone"),
  email: text("email"),
  street: text("street"),
  houseNumber: text("house_number"),
  city: text("city"),
  zip: text("zip"),
  // הכתובת המלאה, מחושבת בשמירה מהשדות למעלה. משמשת לתצוגה.
  address: text("address"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  emergencyFirstName: text("emergency_first_name"),
  emergencyLastName: text("emergency_last_name"),
  // השם המלא של איש הקשר, מחושב בשמירה. משמש לתצוגה.
  emergencyName: text("emergency_name"),
  emergencyPhone: text("emergency_phone"),
  notes: text("notes"),
  // עובד לא פעיל נשאר עם ההיסטוריה שלו, אבל לא נספר בבקרת התעודות.
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const employeeFiles = pgTable(
  "employee_files",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    data: bytea("data").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("employee_files_employee_idx").on(t.employeeId)],
);

export const employeeCerts = pgTable(
  "employee_certs",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    type: text("type").$type<(typeof CERT_TYPES)[number]>().notNull(),
    // שם חופשי כשהסוג "אחר", או פירוט (למשל דרגה).
    name: text("name"),
    number: text("number"),
    issuedOn: date("issued_on"),
    // תעודה בלי תאריך תפוגה לא נכנסת לבקרת החידושים.
    expiresOn: date("expires_on"),
    fileId: integer("file_id").references(() => employeeFiles.id, { onDelete: "set null" }),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("employee_certs_employee_idx").on(t.employeeId), index("employee_certs_expires_idx").on(t.expiresOn)],
);

// שעון נוכחות: כרגע טל או משה מזינים. clockOut ריק = העובד במשמרת עכשיו.
export const attendance = pgTable(
  "attendance",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    clockIn: timestamp("clock_in", { withTimezone: true }).notNull(),
    clockOut: timestamp("clock_out", { withTimezone: true }),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("attendance_employee_idx").on(t.employeeId, t.clockIn)],
);

// יומן שיחות: כל שיחה, פגישה או התכתבות עם לקוח או ליד, עם המועד שבו התקיימה וסיכום.
// שיחה שתועדה בליד עוברת גם ללקוח כשהליד מומר (customer_id מתמלא בהמרה).
export const calls = pgTable(
  "calls",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id").references(() => customers.id, { onDelete: "cascade" }),
    // ליד שנמחק: השיחות שלו נמחקות בפעולת המחיקה, חוץ ממה שכבר שייך ללקוח.
    leadId: integer("lead_id").references(() => leads.id, { onDelete: "set null" }),
    contactId: integer("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    kind: text("kind").$type<(typeof CALL_KINDS)[number]>().notNull().default("שיחת טלפון"),
    summary: text("summary").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("calls_customer_idx").on(t.customerId, t.occurredAt),
    index("calls_lead_idx").on(t.leadId, t.occurredAt),
  ],
);
