import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "../../../node_modules/typescript/lib/typescript.js";
import mysql from "mysql2";
import slugify from "slugify";

const root = fileURLToPath(new URL("../../../", import.meta.url));

function readConstant(relativePath, name) {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  const tree = ts.createSourceFile(relativePath, source, ts.ScriptTarget.Latest, true);
  let initializer;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(tree) === name) initializer = node.initializer;
    ts.forEachChild(node, visit);
  }
  visit(tree);
  if (!initializer) throw new Error(`Missing constant ${name} in ${relativePath}`);
  return vm.runInNewContext(`(${initializer.getText(tree)})`, {}, { timeout: 1000 });
}

const services = readConstant("src/data/site.ts", "SERVICES");
const industries = readConstant("src/data/site.ts", "INDUSTRIES");
const testimonials = readConstant("src/routes/index.tsx", "TESTIMONIALS");
const clients = JSON.parse(fs.readFileSync(path.join(root, "src/data/client-logos.json"), "utf8"));
const serviceImages = readConstant("api/src/scripts/seedServiceImages.js", "serviceImages");
const combos = readConstant("api/src/scripts/seedComboSets.js", "items");
const sql = [
  "-- Import hostinger-import.sql first, then import this file into the selected database.",
  "-- Seed source: website static content. This is not an export of local admin changes.",
  "-- Service images and client logos are stored as database BLOBs.",
  "-- No admin account, passwords, or invented product-image associations are included.",
  "SET NAMES utf8mb4;",
  "START TRANSACTION;",
];
const counts = { services: 0, categories: 0, products: 0, industries: 0, clients: 0, testimonials: 0, variants: 0, images: 0 };
const slug = (name) => slugify(name.replace(/&/g, "and"), { lower: true, strict: true });
const emit = (query, values = []) => sql.push(mysql.format(query, values) + ";");
const mimeTypes = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };

function image(relativePath) {
  const filename = path.basename(relativePath);
  const mime = mimeTypes[path.extname(filename).toLowerCase()];
  if (!mime) throw new Error(`Unsupported image: ${relativePath}`);
  counts.images += 1;
  return [fs.readFileSync(path.join(root, relativePath)), mime, filename];
}

const productSlugs = new Set();
for (const [index, service] of services.entries()) {
  emit(
    `INSERT INTO services (name, slug, short_description, description, display_order, sort_order, status)
     VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')
     ON DUPLICATE KEY UPDATE name=VALUES(name), short_description=VALUES(short_description), description=VALUES(description), display_order=VALUES(display_order), sort_order=VALUES(sort_order)`,
    [service.name, service.slug, service.blurb, service.blurb, index, index],
  );
  emit("SET @service_id = (SELECT id FROM services WHERE slug = ?)", [service.slug]);
  counts.services += 1;
  const match = serviceImages.find((entry) => entry[1] === service.slug);
  if (match) {
    emit("UPDATE services SET image_data=?, image_mime_type=?, image_filename=?, image_url=NULL WHERE id=@service_id",
      image(`src/assets/services/${match[0]}`));
  }
  for (const [order, name] of service.subs.entries()) {
    const productSlug = `${service.slug}-${slug(name)}`;
    if (productSlugs.has(productSlug)) throw new Error(`Duplicate product: ${productSlug}`);
    productSlugs.add(productSlug);
    emit(`INSERT INTO categories (service_id, name, slug, description, display_order, sort_order, status)
      VALUES (@service_id, ?, ?, ?, ?, ?, 'ACTIVE')
      ON DUPLICATE KEY UPDATE service_id=VALUES(service_id), name=VALUES(name), description=VALUES(description), display_order=VALUES(display_order)`,
    [name, productSlug, `${name} category`, order, order]);
    emit("SET @category_id = (SELECT id FROM categories WHERE slug = ?)", [productSlug]);
    emit(`INSERT INTO products (category_id, name, slug, short_description, description, display_order, sort_order, status)
      VALUES (@category_id, ?, ?, ?, ?, ?, ?, 'ACTIVE')
      ON DUPLICATE KEY UPDATE category_id=VALUES(category_id), name=VALUES(name), short_description=VALUES(short_description), description=VALUES(description), display_order=VALUES(display_order)`,
    [name, productSlug, `${name} by Shivrudra Graphics`, `${name} service by Shivrudra Graphics.`, order, order]);
    counts.categories += 1;
    counts.products += 1;
  }
}

for (const [index, name] of industries.entries()) {
  emit(`INSERT INTO industries (name, slug, display_order, sort_order, status) VALUES (?, ?, ?, ?, 'ACTIVE')
    ON DUPLICATE KEY UPDATE name=VALUES(name), display_order=VALUES(display_order)`, [name, slug(name), index, index]);
  counts.industries += 1;
}
for (const [index, client] of clients.entries()) {
  const names = [client.name, ...(client.aliases || [])];
  const marks = names.map(() => "?").join(",");
  emit(`SET @client_id = (SELECT id FROM clients WHERE name IN (${marks}) OR logo_filename=? ORDER BY id LIMIT 1)`, [...names, client.fileName]);
  emit("INSERT INTO clients (name, display_order, status) SELECT ?, ?, 'ACTIVE' WHERE @client_id IS NULL", [client.name, index]);
  emit("SET @client_id = COALESCE(@client_id, LAST_INSERT_ID())");
  emit("UPDATE clients SET name=?, logo_data=?, logo_mime_type=?, logo_filename=?, logo_url=NULL, display_order=? WHERE id=@client_id",
    [client.name, ...image(`src/assets/client logos/${client.fileName}`), index]);
  counts.clients += 1;
}
for (const [index, item] of testimonials.entries()) {
  emit(`INSERT INTO testimonials (client_name, designation, testimonial, rating, display_order, status)
    SELECT ?, ?, ?, 5, ?, 'ACTIVE' WHERE NOT EXISTS
    (SELECT 1 FROM testimonials WHERE client_name=? AND testimonial=?)`, [item.name, item.role, item.text, index, item.name, item.text]);
  counts.testimonials += 1;
}
const comboSlug = "corporate-gift-combo-sets";
if (productSlugs.has(comboSlug)) {
  emit("SET @combo_product_id = (SELECT id FROM products WHERE slug=?)", [comboSlug]);
  for (const [index, [name, count]] of combos.entries()) {
    emit(`INSERT INTO product_variants (product_id, name, item_count, display_order, status)
      SELECT @combo_product_id, ?, ?, ?, 'ACTIVE' WHERE NOT EXISTS
      (SELECT 1 FROM product_variants WHERE product_id=@combo_product_id AND name=?)`, [name, count, index + 1, name]);
    counts.variants += 1;
  }
}
sql.push("COMMIT;", "");
const output = path.join(root, "api/seed.sql");
fs.writeFileSync(output, sql.join("\n"));
console.log(JSON.stringify({ output: "api/seed.sql", bytes: fs.statSync(output).size, ...counts }));
