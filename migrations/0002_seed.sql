-- Data awal: menu, tambahan, pengaturan struk

INSERT INTO menu_items (category,name,price_local,price_gofood,price_grab,price_shopee,sort) VALUES
('Chicken','Box Chicken',60000,105000,97500,97500,1),
('Chicken','Extra Chicken',34000,59500,55250,55250,2),
('Chicken','Large Chicken',29000,50750,47125,47125,3),
('Chicken','Medium Chicken',20000,35000,32500,32500,4),
('Chicken','Shawarma Chicken Fries',25000,43750,40625,40625,5),
('Chicken','Shawarma Chicken Rice',25000,43750,40625,40625,6),
('Beef','Box Beef',80000,140000,130000,130000,7),
('Beef','Extra Beef',42000,73500,68250,68250,8),
('Beef','Large Beef',35000,61250,56875,56875,9),
('Beef','Medium Beef',30000,52500,48750,48750,10),
('Beef','Shawarma Beef Fries',35000,61250,56875,56875,11),
('Beef','Shawarma Beef Rice',35000,61250,56875,56875,12),
('Fries','Cheese with Fries',0,0,0,0,13),
('Fries','Original Fries',10000,17500,16250,16250,14),
('Fries','BBQ Fries',11000,19250,17875,17875,15),
('Fries','Cheese Fries',11000,19250,17875,17875,16),
('Sauce','Garlic Sauce',3000,5250,4875,4875,17),
('Sauce','Tahini Sauce',4000,7000,6500,6500,18),
('Sauce','Cheese',0,0,0,0,19),
('Drink','Nipis Madu',4500,7875,7313,7313,20),
('Drink','Le Minerale',3000,5250,4875,4875,21),
('Drink','Teh Pucuk',0,0,0,0,22);

INSERT INTO addons (name,price,sort) VALUES
('Pedas',0,1),('Saus Tomat',0,2),('Keju',0,3);

INSERT INTO settings (key,value) VALUES
('store_name','"THE SHAWARMA"'),
('receipt_header','[]'),
('receipt_footer','["Terima kasih!"]'),
('paper_width','58');
