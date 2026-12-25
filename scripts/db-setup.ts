import { seedEmployees } from "../lib/db/seed";
import { databaseSettings, openMigrated, run } from "./database";

run(async () => {
  const added = await seedEmployees(await openMigrated(databaseSettings()));
  console.log("Database ready.");
  console.log(added ? `Added ${added} employees.` : "Employees already exist, so none were added.");
});
