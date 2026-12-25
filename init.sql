CREATE TABLE coins (
  id serial PRIMARY KEY,
  name varchar(60) NOT NULL,
  ticker varchar(12) UNIQUE NOT NULL,
  note varchar(240) NOT NULL DEFAULT ''
);
