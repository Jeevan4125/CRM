CREATE SEQUENCE user_number_seq
    START WITH 60100292340
    INCREMENT BY 1
    MINVALUE 10000000000
    MAXVALUE 99999999999
    NO CYCLE;

ALTER TABLE users
    ADD COLUMN user_number BIGINT;

ALTER TABLE users
    ALTER COLUMN user_number SET DEFAULT nextval('user_number_seq');

UPDATE users
SET user_number = nextval('user_number_seq')
WHERE user_number IS NULL;

ALTER TABLE users
    ALTER COLUMN user_number SET NOT NULL;

ALTER SEQUENCE user_number_seq OWNED BY users.user_number;

ALTER TABLE users
    ADD CONSTRAINT uk_users_user_number UNIQUE (user_number);

ALTER TABLE users
    ADD CONSTRAINT chk_users_user_number_eleven_digits
    CHECK (user_number BETWEEN 10000000000 AND 99999999999);
