# A lost password

For whoever looks after the PC. Find the case and follow its steps. Nothing here deletes data.

| Who lost it | What to do |
|---|---|
| Someone who isn't an admin | [An admin gives them a temporary one](#1-another-admin-can-help) |
| An admin, and there is another one | [The other admin gives them a temporary one](#1-another-admin-can-help) |
| The only admin, who has the recovery code | [Use the code](#2-with-the-recovery-code) |
| The only admin, who doesn't have the code | [Do the setup again](#3-without-a-password-and-without-the-code) |

## 1. Another admin can help

1. The admin opens *Usuarios* and presses *Nueva contraseña* in that person's row.
2. They write a temporary password twice, and tell it to the person.
3. The person logs in with it, and the application asks them to choose their own.

The earlier password stops working at once, and that person's open windows go back to the login.

## 2. With the recovery code

It is the code of 12 characters that was written down after the setup, such as `K7QF-9XHM-2RTW`.

1. In the login, press *Olvidé mi contraseña*.
2. Write the code, the admin's username and a new password twice.
3. **Write down the new code that appears, and cross out the one you used.** It no longer works.

After 5 wrong codes in a row, wait 30 seconds.

## 3. Without a password and without the code

This needs access to PostgreSQL, so only someone who administers the PC can do it. It takes the access away from every admin, and then the application shows the setup again. **Users, history, terminals and punches are kept.**

1. Find the address of the database: it is `url` in the `[database]` part of `server.toml`, the server's settings. In development the file is `.dev-data/server.toml`.
2. Open the database with that address. On Windows, `psql` is in `C:\Program Files\PostgreSQL\18\bin`.

   ```sh
   psql "postgres://user:password@127.0.0.1:5432/attendance"
   ```

3. Run these lines. They take away the access of the admins and close every open session:

   ```sql
   BEGIN;
   UPDATE users SET active = false WHERE role = 'admin';
   UPDATE sessions SET ended_at = now() WHERE ended_at IS NULL;
   COMMIT;
   ```

4. Close the application and open it again. It shows *Configuración inicial*.
5. Write the company's name and the new admin. **Use a username that nobody has had**, because the earlier ones are still taken.
6. **Write down the new recovery code**, and keep it away from this PC. The earlier one no longer works.
7. In *Usuarios*, the earlier admins are at the end as *Desactivado*. To give one their access back, press *Reactivar* and then *Nueva contraseña*.

Step 3 isn't in *Historial*, because the application didn't make that change. Write down somewhere who did it, when and why.
