import { PLANS } from "@/config/plans";

const display = {
  fontFamily: "var(--font-display)",
  fontWeight: 800,
  fontStretch: "125%",
  letterSpacing: "-0.035em",
};

/** Points Clerk's prebuilt screens at our design tokens, so a token change reaches them too. */
export const clerkAppearance = {
  variables: {
    colorPrimary: "var(--color-lime)",
    colorPrimaryForeground: "var(--color-night)",
    colorForeground: "var(--color-ink)",
    colorMutedForeground: "var(--color-ink-soft)",
    colorMuted: "var(--color-mist)",
    colorBackground: "var(--color-paper)",
    colorInput: "var(--color-paper)",
    colorInputForeground: "var(--color-ink)",
    colorBorder: "var(--color-ink)",
    colorNeutral: "var(--color-ink)",
    colorRing: "var(--color-ink)",
    colorDanger: "var(--color-danger)",
    borderRadius: "1rem",
    fontFamily: "inherit",
    fontSize: "1rem",
  },
  elements: {
    formButtonPrimary: { borderRadius: "999px", fontWeight: 600, boxShadow: "none", backgroundImage: "none" },
    // Lime is too light to read as text on cream.
    formFieldAction: { color: "var(--color-ink)", textDecoration: "underline" },
    footerActionLink: { color: "var(--color-ink)", fontWeight: 600, textDecoration: "underline" },
    navbarButton: { color: "var(--color-ink)" },
    menuButton: { color: "var(--color-ink)" },
    profileSectionPrimaryButton: { color: "var(--color-ink)", textDecoration: "underline" },
    formButtonReset: { color: "var(--color-ink)" },
    formResendCodeLink: { color: "var(--color-ink)", textDecoration: "underline" },
  },
};

const bare = { width: "100%", maxWidth: "none", margin: 0, border: 0, boxShadow: "none", background: "transparent" };

/** Sign-in screens sit directly on the page beside a photo, instead of in a card. */
export const authAppearance = {
  elements: {
    rootBox: { width: "100%" },
    cardBox: { ...bare, borderRadius: 0, overflow: "visible" },
    card: { ...bare, padding: 0, gap: "1.5rem" },
    header: { textAlign: "left", alignItems: "flex-start" },
    headerTitle: { ...display, fontSize: "clamp(2.125rem, 4vw, 3.125rem)", lineHeight: 1.04, textAlign: "left" },
    headerSubtitle: { fontSize: "1.125rem", color: "var(--color-ink)", textAlign: "left" },
    logoBox: { display: "none" },
    formButtonPrimary: { minHeight: "3.5rem", fontSize: "1.0625rem" },
    socialButtonsIconButton: { minHeight: "3.375rem", borderRadius: "999px" },
    socialButtonsBlockButton: { minHeight: "3.375rem", borderRadius: "999px" },
    formFieldInput: { minHeight: "3.375rem", fontSize: "1rem" },
    formFieldLabel: { fontSize: "1rem", fontWeight: 600 },
    footer: { background: "transparent", marginTop: "0.5rem" },
    footerAction: { justifyContent: "flex-start", padding: "0.75rem 0" },
    footerActionText: { fontSize: "1rem", color: "var(--color-ink)" },
    footerActionLink: { fontSize: "1rem" },
  },
};

/** Account and team settings fill the page instead of floating on it. */
export const profileAppearance = {
  elements: {
    rootBox: { width: "100%" },
    cardBox: { ...bare, borderRadius: "1.75rem", overflow: "hidden", background: "var(--color-paper)" },
    navbar: { background: "var(--color-mist)", width: "100%", maxWidth: "none" },
    scrollBox: { background: "var(--color-paper)", borderRadius: 0 },
  },
};

const newTeam = {
  title: "Name your team",
  subtitle: "Your chats, photos and images are shared with the people in it.",
  formButtonSubmit: "Create team",
};

/** Clerk's screens speak like the rest of the app. */
export const clerkWords = {
  signIn: {
    start: {
      title: "Welcome back",
      subtitle: "Your chats and photos are where you left them.",
      actionText: "New here?",
      actionLink: "Create an account",
    },
  },
  signUp: {
    start: {
      title: "Create your account",
      subtitle: `You get ${PLANS.free.monthlyCredits} free images every month. No card needed.`,
      actionText: "Have an account?",
    },
    emailCode: { title: "Check your email", subtitle: "Type the code we just sent you." },
    continue: { title: "Almost in", subtitle: "One last step and you’re on the set." },
  },
  taskChooseOrganization: {
    chooseOrganization: {
      title: "Choose a team",
      subtitle: "Open one you’re in, or start your own.",
      action__createOrganization: "Start a new team",
    },
    createOrganization: { ...newTeam, formFieldLabel__name: "Team name", formFieldInputPlaceholder__name: "Solara" },
  },
  organizationList: {
    title: "Choose a team",
    titleWithoutPersonal: "Choose a team",
    subtitle: "Open one you’re in, or start your own.",
    createOrganization: "Start a new team",
    action__createOrganization: "Start a new team",
  },
  createOrganization: { title: newTeam.title, formButtonSubmit: newTeam.formButtonSubmit },
  formFieldLabel__organizationName: "Team name",
  formFieldInputPlaceholder__organizationName: "Solara",
  organizationSwitcher: {
    notSelected: "No team chosen",
    action__createOrganization: "Start a new team",
    action__manageOrganization: "Team settings",
  },
  organizationProfile: {
    navbar: { title: "Team", description: "Name, people and invoices." },
    profilePage: {
      dangerSection: { leaveOrganization: { title: "Leave team" }, deleteOrganization: { title: "Delete team" } },
    },
  },
};
