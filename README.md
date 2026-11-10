# Campus Bite Pickup

/skill:migrate-external-project Source: code archive. Migrate the attached project into Lovable.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6340a39a-9b62-42f9-827c-da142113ef4d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Google sign-in and account roles

The sign-in screen offers email/password first and Google sign-in second. Email/password accounts must use an `@ofppt-edu.ma` address; Google sign-in requests the OFPPT Workspace domain and checks the returned account address. Before Google sign-in can work in a deployed project, enable the Google OAuth provider in the Lovable Cloud authentication settings and configure the provider's client credentials and the authorized redirect URLs for the published app (and any required preview origin). Keep OAuth secrets in the provider settings, never in source control. Student ordering still requires linking to an enabled school allowlist record.

Administrator access is not self-service. After the intended administrator has authenticated, assign the `admin` role to that account through the project's trusted admin workflow. Do not grant admin access based only on an email submitted by the browser. Shop dashboard access likewise requires an administrator-assigned shop role and shop membership.
