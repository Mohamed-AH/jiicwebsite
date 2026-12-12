/**
 * SAMPLE content for previews only. Loaded when the DEMO_CONTENT setting is "1"
 * and the database is empty. Every page then shows a "Preview with sample content"
 * banner. Turn DEMO_CONTENT off before launch; editors add the real content in the Desk.
 */
function isoDate(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

export async function seedDemo(db: D1Database) {
  const s = (sql: string, ...args: unknown[]) => db.prepare(sql).bind(...args);
  const classes: [string, string, string, number, string, string | null, string, string, string, string][] = [
    // title, lang, category, weekday(0=Sun), start, end, teacher, place, audience, language
    ["അഹ്‌ലുൽ ഖുർആൻ", "ml", "quran", 6, "20:30", "21:30", "Teacher name", "Online (YouTube live)", "Everyone", "Malayalam"],
    ["ലേൺ ദ ഖുർആൻ", "ml", "quran", 0, "20:00", "21:00", "Teacher name", "Main hall", "Men", "Malayalam"],
    ["Hadith class", "en", "hadith", 1, "20:15", "21:15", "Teacher name", "Main hall", "Men", "Malayalam"],
    ["Ladies' Quran study", "en", "quran", 2, "10:00", "11:30", "Teacher name", "Ladies' hall", "Women", "Malayalam"],
    ["Tahfeez ul Quran", "en", "tahfeez", 3, "16:30", "18:30", "Teacher name", "Classrooms", "Children", "Arabic"],
    ["Family evening", "en", "family", 4, "20:30", "22:00", "Guest speaker", "Main hall", "Families", "Malayalam"],
    ["വെള്ളിയാഴ്ച പ്രഭാഷണം", "ml", "talk", 5, "10:30", "11:45", "Guest speaker", "Main hall", "Everyone", "Malayalam"],
    ["Madrasa (weekend)", "en", "madrasa", 5, "08:00", "10:00", "Madrasa staff", "Classrooms", "Children", "Malayalam"],
    ["Madrasa (weekend)", "en", "madrasa", 6, "08:00", "10:00", "Madrasa staff", "Classrooms", "Children", "Malayalam"],
  ];
  const stmts: D1PreparedStatement[] = classes.map((c, i) =>
    s(
      `INSERT INTO classes (title,title_lang,category,weekday,start_time,end_time,teacher,place,audience,language,sort) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], i,
    ),
  );
  stmts.push(
    s(
      `INSERT INTO notices (type,title,title_ml,caption,poster_text,image_key,image_alt,image_w,image_h,programme,show_from,show_until,pinned,link_url,link_label) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      "admission", "Madrasa admissions open", "മദ്രസ അഡ്മിഷൻ", "Sample notice: applications for the new academic year.",
      "Sample poster. Madrasa admissions for the new academic year. Classes for ages 5 to 14. Apply online or at the office.",
      "/demo/admission-poster.svg", "Sample admission poster in green and cream with the JIIC emblem", 800, 1000, "madrasa",
      isoDate(-5), isoDate(40), 1, "/admissions/", "Apply now",
    ),
    s(
      `INSERT INTO notices (type,title,caption,poster_text,image_key,image_alt,image_w,image_h,show_from,show_until) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      "event", "Family gathering", "Sample event notice.", "Sample poster. Family gathering at the main hall, Thursday evening.",
      "/demo/event-poster.svg", "Sample event poster with a lantern illustration", 800, 1000, isoDate(-2), isoDate(10),
    ),
    s(
      `INSERT INTO notices (type,title,caption,poster_text,image_key,image_alt,image_w,image_h,show_from,show_until,link_url,link_label) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      "exam", "Exam results published", "Sample notice: check results with roll number.", "Sample notice. Annual exam results are published.",
      "/demo/results-poster.svg", "Sample results notice", 800, 1000, isoDate(-1), isoDate(20), "/results/", "Check results",
    ),
  );
  const news: [string, string, string, string, string, string, number][] = [
    ["sample-quran-course-launch", "Sample: new Quran course begins", "announcement", "A sample announcement showing how JIIC's own news appears, with the date and a lead image.", "en", "", -3],
    ["sample-arts-day", "Sample: Arts Day report", "report", "A sample report from an activity, linked to its video recording.", "en", "", -12],
    ["sample-press", "സാമ്പിൾ: പത്രവാർത്ത", "press", "A sample imported newspaper article, credited to its paper.", "ml", "Sample Paper", -20],
  ];
  for (const n of news) {
    const d = isoDate(n[6]);
    stmts.push(
      s(
        `INSERT INTO news (slug,year,kind,title,title_lang,excerpt,body_html,body_lang,publisher,permission,published_at,status) VALUES (?,?,?,?,?,?,?,?,?,?,?, 'published')`,
        n[0], Number(d.slice(0, 4)), n[2], n[1], n[4], n[3], `<p>${n[3]}</p>`, n[4], n[5] || null, n[5] ? "granted" : "own", d,
      ),
    );
  }
  await db.batch(stmts);
}

/** A sample exam with made-up results, so the results lookup can be tried in a preview. */
export async function seedDemoExam(db: D1Database) {
  const exam = await db
    .prepare(
      `INSERT INTO exams (slug,title,title_ml,academic_year,mode,second_field,subjects,status) VALUES (?,?,?,?,?,?,?,'published') RETURNING id`,
    )
    .bind("sample-annual-exam", "Sample: Madrasa annual exam", "മാതൃക: മദ്രസ വാർഷിക പരീക്ഷ", "Sample year", "lookup", "dob", JSON.stringify(["Quran", "Arabic", "Aqeedah"]))
    .first<{ id: number }>();
  if (!exam) return;
  const rows: [string, string, string, string, Record<string, number>, string][] = [
    ["101", "Sample Student One", "2015-03-14", "Class 3", { Quran: 92, Arabic: 85, Aqeedah: 88 }, "A+"],
    ["102", "Sample Student Two", "2016-07-02", "Class 2", { Quran: 78, Arabic: 81, Aqeedah: 90 }, "A"],
  ];
  await db.batch(
    rows.map((r) =>
      db
        .prepare(`INSERT INTO results (exam_id,roll,name,check_value,class_name,marks,total,grade) VALUES (?,?,?,?,?,?,?,?)`)
        .bind(exam.id, r[0], r[1], r[2], r[3], JSON.stringify(r[4]), String(Object.values(r[4]).reduce((a, b) => a + b, 0)), r[5]),
    ),
  );
}
