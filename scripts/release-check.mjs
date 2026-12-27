// Does not load .env, print values or connect to a database. Supply deployment env externally.
const vars = process.env;
const problems = [];
for (const name of ["DATABASE_URL","DIRECT_URL","BETTER_AUTH_SECRET","BETTER_AUTH_URL","NEXT_PUBLIC_APP_URL",
  "OMNIDIM_API_KEY","OMNIDIM_WEBHOOK_SECRET","CRON_SECRET","FIREBASE_PROJECT_ID","FIREBASE_CLIENT_EMAIL","FIREBASE_PRIVATE_KEY"]) {
  if (!vars[name]?.trim()) problems.push("Missing "+name);
}
for (const name of ["NEXT_PUBLIC_APP_URL","BETTER_AUTH_URL"]) {
  if (!vars[name]) continue;
  try {
    const u = new URL(vars[name]);
    if (u.protocol !== "https:" || u.username || u.password || u.hash || u.search || u.pathname !== "/")
      problems.push("Expected HTTPS origin in "+name);
  } catch { problems.push("Invalid URL in "+name); }
}
if (vars.NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS === "true") problems.push("Disable production demo accounts");
if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode=1;
} else console.log("Configuration presence check passed. Verify the deployed services separately.");
