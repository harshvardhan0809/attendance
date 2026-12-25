import { seedEmployees } from "../lib/db/seed";
import { withDatabase } from "./database";

withDatabase(async (db) => {
  const added = await seedEmployees(db);
  console.log("Database ready.");
  console.log(added ? `Added ${added} employees.` : "Employees already exist, so none were added.");
});
