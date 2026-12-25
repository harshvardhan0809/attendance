import { openDatabase } from "../lib/db/open";
import { seedEmployees } from "../lib/db/seed";
import { databaseFile } from "./database-file";

const file = databaseFile();
const added = seedEmployees(openDatabase(file));
console.log(`Database ready: ${file}`);
console.log(added ? `Added ${added} employees.` : "Employees already exist, so none were added.");
