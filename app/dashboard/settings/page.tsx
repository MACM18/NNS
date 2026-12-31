"use client";

import { useState, useEffect, useRef } from "react";
import { AuthWrapper } from "@/components/auth/auth-wrapper";
import { useAuth } from "@/contexts/auth-context";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  User,
  Building,
  Bell,
  Shield,
  Database,
  Palette,
  Download,
  Upload,
  Trash2,
  Save,
  Eye,
  EyeOff,
  Plus,
  CreditCard,
  Mail,
  Calendar,
  SettingsIcon,
  Sun,
  Moon,
  Monitor,
  Smartphone,
  Key,
  Loader2,
  Copy,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { useNotification } from "@/contexts/notification-context";
import { BrowserPushSettings } from "@/components/settings/browser-push-settings";
import { useTheme } from "next-themes";
import { PageSkeleton } from "@/components/skeletons/page-skeleton";
import { useToast } from "@/hooks/use-toast";
import { PricingSchedulePanel } from "@/components/settings/pricing-schedule-panel";

const EMAIL_UPDATE_OPTIONS = [
  ["app_notifications", "App alerts", "Operational alerts sent to user account emails."],
  ["sheet_updates", "Google Sheets updates", "Monthly sheet links, sharing reports, and import summaries."],
  ["report_updates", "Report links", "Monthly report links requested by a user or manager."],
  ["payroll_updates", "Payroll updates", "Payslips and payroll period notifications."],
  ["operations_digest", "Operations digest", "Periodic summaries of operations activity."],
  ["system_updates", "System updates", "Important service and maintenance announcements."],
] as const;

const SETTINGS_SECTIONS = [
  { value: "profile", label: "Account", description: "Profile and sign-in email", icon: User, group: "Personal" },
  { value: "notifications", label: "Notifications", description: "Email and push preferences", icon: Bell, group: "Personal" },
  { value: "security", label: "Security", description: "Password, two-factor authentication and sessions", icon: Shield, group: "Personal" },
  { value: "appearance", label: "Appearance", description: "Choose your dashboard theme", icon: Palette, group: "Personal" },
  { value: "company", label: "Company", description: "Business details, bank accounts and pricing", icon: Building, group: "Workspace", roles: ["admin", "moderator", "superadmin"] },
  { value: "data", label: "Backup & restore", description: "Export data and review backup imports", icon: Database, group: "Workspace" },
  { value: "email", label: "Email delivery", description: "Delivery controls and provider configuration", icon: Mail, group: "Workspace", roles: ["admin", "superadmin"] },
];

export default function SettingsPage() {
  const { user, profile, loading } = useAuth();
  const { addNotification } = useNotification();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState("profile");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isOAuthUser, setIsOAuthUser] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [backupFile, setBackupFile] = useState<any>(null);
  const [backupPreview, setBackupPreview] = useState<any>(null);
  const [backupMappings, setBackupMappings] = useState<Record<string, string>>({});
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupConfirmed, setBackupConfirmed] = useState(false);
  const [backupError, setBackupError] = useState("");
  const backupInputRef = useRef<HTMLInputElement>(null);

  // Password change state
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  // Profile form data
  const [emailChangeData, setEmailChangeData] = useState({
    newEmail: "",
    confirmEmail: "",
    currentPassword: "",
    twoFactorCode: "",
  });
  const [emailChangePending, setEmailChangePending] = useState<string | null>(null);

  // Company settings data
  const [companyData, setCompanyData] = useState({
    company_name: "NNS Enterprise",
    address: "",
    contact_numbers: [""],
    website: "",
    registered_number: "",
    pricing_tiers: [
      { min_length: 0, max_length: 100, rate: 6000 },
      { min_length: 101, max_length: 200, rate: 6500 },
      { min_length: 201, max_length: 300, rate: 7200 },
      { min_length: 301, max_length: 400, rate: 7800 },
      { min_length: 401, max_length: 500, rate: 8200 },
      { min_length: 501, max_length: 999999, rate: 8400 },
    ],
    bank_details: {
      bank_name: "",
      account_title: "",
      account_number: "",
      branch_code: "",
      iban: "",
    },
  });

  // Notification preferences
  const [notificationSettings, setNotificationSettings] = useState({
    email_notifications: true,
    app_notifications: true,
    sheet_updates: true,
    report_updates: true,
    payroll_updates: true,
    operations_digest: true,
    system_updates: false,
  });
  const [adminEmailPreferenceState, setAdminEmailPreferenceState] = useState({ updatesEnabled: true, disabledCategories: [] as string[] });
  const [emailPolicySettings, setEmailPolicySettings] = useState({
    updatesEnabled: true,
    categories: { app_notifications: true, sheet_updates: true, report_updates: true, payroll_updates: true, operations_digest: true, system_updates: true },
  });
  const [emailPolicySaving, setEmailPolicySaving] = useState(false);

  // Security settings
  const [securitySettings, setSecuritySettings] = useState({
    two_factor_enabled: false,
    session_timeout: "30",
    login_alerts: true,
    password_expiry: "90",
  });

  // 2FA state
  const [twoFactorStatus, setTwoFactorStatus] = useState({
    enabled: false,
    canEnable: true,
    backupCodesRemaining: null as number | null,
    isOAuthUser: false,
  });
  const [twoFactorSetup, setTwoFactorSetup] = useState({
    loading: false,
    qrCode: "",
    secret: "",
    backupCodes: [] as string[],
    showBackupCodes: false,
    verificationCode: "",
    step: "idle" as "idle" | "setup" | "qr" | "verify" | "backup" | "complete",
    regeneratePassword: "",
    showRegenerateDialog: false,
    disablePassword: "",
    showDisableDialog: false,
    error: "",
  });

  // Email settings state (Admin only)
  const [emailSettings, setEmailSettings] = useState({
    provider: "resend" as "resend" | "smtp",
    fromEmail: "noreply@nns.lk",
    fromName: "NNS Enterprise",
    resendApiKey: "",
    smtpHost: "",
    smtpPort: 587,
    smtpSecure: true,
    smtpUser: "",
    smtpPassword: "",
    hasEnvConfig: false,
    loading: false,
    testing: false,
  });

  useEffect(() => {
    fetchCompanySettings();
    fetchNotificationSettings();
    fetchSecuritySettings();
    checkOAuthUser();
    fetch2FAStatus();
    if (["admin", "superadmin"].includes((profile?.role || "").toLowerCase())) {
      fetchEmailSettings();
      fetchEmailPolicySettings();
    }
  }, [user, profile?.role]);

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab && ["profile", "company", "notifications", "security", "appearance", "data", "email"].includes(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, []);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("email_change_token");
    if (!token) return;
    fetch("/api/profile/email-change/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to confirm email change");
        addNotification({ title: "Email updated", message: result.message, type: "success", category: "system" });
        window.history.replaceState({}, "", "/dashboard/settings");
      })
      .catch((error) => addNotification({ title: "Email verification failed", message: error.message, type: "error", category: "system" }));
  }, [addNotification]);

  const checkOAuthUser = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch(`/api/profile/${user.id}`);
      if (response.ok) {
        const data = await response.json();
        // Check if user has Google account and no password
        setIsOAuthUser(data.isOAuthUser || false);
      }
    } catch (error) {
      console.error("Error checking OAuth status:", error);
    }
  };

  const normalizeTiers = (tiers: any): typeof companyData.pricing_tiers => {
    if (!tiers) return companyData.pricing_tiers;
    // If tiers is an object keyed by range like { "0-100": 6000, "500+": 8400 }
    if (typeof tiers === "object" && !Array.isArray(tiers)) {
      return Object.entries(tiers).map(([range, rate]) => {
        if (range === "500+") {
          return {
            min_length: 501,
            max_length: 999999,
            rate: Number(rate) || 0,
          };
        }
        const [min, max] = range.split("-").map((v) => Number(v));
        return {
          min_length: Number.isFinite(min) ? min : 0,
          max_length: Number.isFinite(max) ? max : 999999,
          rate: Number(rate) || 0,
        };
      });
    }

    if (Array.isArray(tiers)) {
      return tiers.map((t: any) => ({
        min_length: Number(t.min_length) || 0,
        max_length:
          t.max_length === 999999 ||
          String(t.max_length) === "" ||
          t.max_length == null
            ? 999999
            : Number(t.max_length) || 999999,
        rate: Number(t.rate) || 0,
      }));
    }

    return companyData.pricing_tiers;
  };

  const fetchCompanySettings = async () => {
    try {
      const response = await fetch("/api/settings/company");
      if (response.ok) {
        const result = await response.json();
        const data = result.data;
        if (data) {
          setCompanyData({
            company_name:
              typeof data.company_name === "string" &&
              data.company_name.trim() !== ""
                ? data.company_name
                : "NNS Enterprise",
            address: typeof data.address === "string" ? data.address : "",
            contact_numbers: Array.isArray(data.contact_numbers)
              ? (data.contact_numbers as string[]).map((n) => String(n))
              : [""],
            website: typeof data.website === "string" ? data.website : "",
            registered_number:
              typeof data.registered_number === "string"
                ? data.registered_number
                : "",
            pricing_tiers: normalizeTiers(data.pricing_tiers),
            bank_details:
              data.bank_details &&
              typeof data.bank_details === "object" &&
              "bank_name" in data.bank_details &&
              "account_title" in data.bank_details &&
              "account_number" in data.bank_details &&
              "branch_code" in data.bank_details &&
              "iban" in data.bank_details
                ? {
                    bank_name: String(
                      (data.bank_details as any).bank_name ?? ""
                    ),
                    account_title: String(
                      (data.bank_details as any).account_title ?? ""
                    ),
                    account_number: String(
                      (data.bank_details as any).account_number ?? ""
                    ),
                    branch_code: String(
                      (data.bank_details as any).branch_code ?? ""
                    ),
                    iban: String((data.bank_details as any).iban ?? ""),
                  }
                : companyData.bank_details,
          });
        }
      }
    } catch (error) {
      console.error("Error fetching company settings:", error);
    }
  };

  const fetchNotificationSettings = async () => {
    try {
      const response = await fetch("/api/settings/notifications");
      if (response.ok) {
        const result = await response.json();
        if (result.data) {
          setNotificationSettings(result.data);
          setAdminEmailPreferenceState({
            updatesEnabled: result.adminUpdatesEnabled !== false,
            disabledCategories: result.adminDisabledCategories || [],
          });
        }
      }
    } catch (err) {
      console.error("Failed to fetch notification settings", err);
    }
  };

  const fetchEmailPolicySettings = async () => {
    try {
      const response = await fetch("/api/settings/email-policy");
      if (!response.ok) return;
      const result = await response.json();
      if (result.data) setEmailPolicySettings(result.data);
    } catch (error) {
      console.error("Failed to load admin email delivery policy", error);
    }
  };

  const saveEmailPolicySettings = async () => {
    setEmailPolicySaving(true);
    try {
      const response = await fetch("/api/settings/email-policy", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailPolicySettings),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update email delivery controls.");
      setEmailPolicySettings(result.data);
      toast({ title: "Email delivery controls saved", description: "Administrator restrictions now apply to all app-generated update emails." });
    } catch (error) {
      toast({ title: "Could not save email controls", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" });
    } finally {
      setEmailPolicySaving(false);
    }
  };

  const fetchSecuritySettings = async () => {
    try {
      const response = await fetch("/api/settings/security");
      if (response.ok) {
        const result = await response.json();
        if (result.data) {
          setSecuritySettings(result.data);
        }
      }
    } catch (err) {
      console.error("Failed to fetch security settings", err);
    }
  };

  const fetch2FAStatus = async () => {
    try {
      const response = await fetch("/api/auth/2fa/status");
      if (response.ok) {
        const result = await response.json();
        if (result.data) {
          setTwoFactorStatus({
            enabled: result.data.twoFactorEnabled,
            canEnable: result.data.canEnable2FA,
            backupCodesRemaining: result.data.backupCodesRemaining,
            isOAuthUser: result.data.isOAuthUser,
          });
          setSecuritySettings((prev) => ({
            ...prev,
            two_factor_enabled: result.data.twoFactorEnabled,
          }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch 2FA status", err);
    }
  };

  const fetchEmailSettings = async () => {
    try {
      const response = await fetch("/api/settings/email");
      if (response.ok) {
        const result = await response.json();
        if (result.data) {
          setEmailSettings((prev) => ({
            ...prev,
            provider: result.data.provider,
            fromEmail: result.data.fromEmail,
            fromName: result.data.fromName,
            resendApiKey: result.data.resendApiKey,
            smtpHost: result.data.smtpHost,
            smtpPort: result.data.smtpPort,
            smtpSecure: result.data.smtpSecure,
            smtpUser: result.data.smtpUser,
            smtpPassword: result.data.smtpPassword,
            hasEnvConfig: result.data.hasEnvConfig,
          }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch email settings", err);
    }
  };

  const handleRequestEmailChange = async () => {
    if (!emailChangeData.newEmail || emailChangeData.newEmail.toLowerCase() !== emailChangeData.confirmEmail.toLowerCase()) {
      addNotification({ title: "Email addresses do not match", message: "Enter the same new email address twice.", type: "error", category: "system" });
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch("/api/profile/email-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailChangeData),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to request email change");
      setEmailChangePending(result.verification_url || "Verification email sent");
      addNotification({ title: "Verification sent", message: result.message, type: "success", category: "system" });
      setEmailChangeData({ newEmail: "", confirmEmail: "", currentPassword: "", twoFactorCode: "" });
    } catch (error) {
      addNotification({ title: "Email change failed", message: error instanceof Error ? error.message : "Unable to request email change", type: "error", category: "system" });
    } finally {
      setIsLoading(false);
    }
  };

  const prepareCompanyPayload = (data: typeof companyData) => {
    const contact_numbers = (data.contact_numbers || [])
      .map((n) => String(n).trim())
      .filter((n) => n !== "");

    const pricing_tiers = (data.pricing_tiers || []).map((t) => ({
      min_length: Number(t.min_length) || 0,
      max_length:
        t.max_length === 999999 ||
        String(t.max_length) === "" ||
        t.max_length == null
          ? 999999
          : Number(t.max_length) || 999999,
      rate: Number(t.rate) || 0,
    }));

    const bank_details = {
      bank_name: String(data.bank_details.bank_name ?? ""),
      account_title: String(data.bank_details.account_title ?? ""),
      account_number: String(data.bank_details.account_number ?? ""),
      branch_code: String(data.bank_details.branch_code ?? ""),
      iban: String(data.bank_details.iban ?? ""),
    };

    return {
      company_name: String(data.company_name || "NNS Enterprise"),
      address: String(data.address || ""),
      contact_numbers,
      website: String(data.website || ""),
      registered_number: String(data.registered_number || ""),
      pricing_tiers,
      bank_details,
    };
  };

  const handleCompanyUpdate = async () => {
    setIsLoading(true);
    try {
      const payload = prepareCompanyPayload(companyData);

      const response = await fetch("/api/settings/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update company settings");
      }

      addNotification({
        title: "Company Settings Updated",
        message: "Company settings have been successfully updated.",
        type: "success",
        category: "system",
      });
    } catch (error: any) {
      addNotification({
        title: "Update Failed",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleNotificationUpdate = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/settings/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notificationSettings),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(
          error.error || "Failed to update notification preferences"
        );
      }

      addNotification({
        title: "Preferences Updated",
        message: "Notification preferences have been saved to your profile.",
        type: "success",
        category: "system",
      });
    } catch (error: any) {
      addNotification({
        title: "Update Failed",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSecurityUpdate = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/settings/security", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(securitySettings),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update security settings");
      }

      addNotification({
        title: "Security Settings Updated",
        message: "Security settings have been saved to your profile.",
        type: "success",
        category: "system",
      });
    } catch (error: any) {
      addNotification({
        title: "Update Failed",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordChange = async () => {
    // Validation
    if (
      !passwordData.currentPassword ||
      !passwordData.newPassword ||
      !passwordData.confirmPassword
    ) {
      addNotification({
        title: "Validation Error",
        message: "Please fill in all password fields.",
        type: "error",
        category: "system",
      });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      addNotification({
        title: "Validation Error",
        message: "New password and confirmation do not match.",
        type: "error",
        category: "system",
      });
      return;
    }

    if (passwordData.newPassword.length < 8) {
      addNotification({
        title: "Validation Error",
        message: "New password must be at least 8 characters long.",
        type: "error",
        category: "system",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to change password");
      }

      addNotification({
        title: "Password Updated",
        message: "Your password has been successfully changed.",
        type: "success",
        category: "system",
      });

      // Clear password fields
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (error: any) {
      addNotification({
        title: "Password Change Failed",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 2FA Functions
  const handleSetup2FA = async () => {
    setTwoFactorSetup((prev) => ({ ...prev, loading: true }));
    try {
      const response = await fetch("/api/auth/2fa/setup", {
        method: "POST",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to set up 2FA");
      }

      const result = await response.json();
      setTwoFactorSetup((prev) => ({
        ...prev,
        loading: false,
        qrCode: result.data.qrCode,
        secret: result.data.secret,
        backupCodes: result.data.backupCodes,
        showBackupCodes: false,
        verificationCode: "",
        step: "qr",
        error: "",
      }));
    } catch (error: unknown) {
      setTwoFactorSetup((prev) => ({ ...prev, loading: false }));
      const errorMessage =
        error instanceof Error ? error.message : "An error occurred";
      addNotification({
        title: "2FA Setup Failed",
        message: errorMessage,
        type: "error",
        category: "system",
      });
    }
  };

  const handleVerify2FA = async () => {
    setTwoFactorSetup((prev) => ({ ...prev, loading: true }));
    try {
      const response = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: twoFactorSetup.verificationCode,
          purpose: "setup",
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Invalid verification code");
      }

      setTwoFactorSetup((prev) => ({
        ...prev,
        loading: false,
        step: "backup",
        showBackupCodes: true,
      }));

      // Update status
      setTwoFactorStatus((prev) => ({
        ...prev,
        enabled: true,
        backupCodesRemaining: 10,
      }));
      setSecuritySettings((prev) => ({
        ...prev,
        two_factor_enabled: true,
      }));

      addNotification({
        title: "2FA Enabled",
        message:
          "Two-factor authentication has been enabled. Save your backup codes!",
        type: "success",
        category: "system",
      });
    } catch (error: any) {
      setTwoFactorSetup((prev) => ({ ...prev, loading: false }));
      addNotification({
        title: "Verification Failed",
        message: error.message,
        type: "error",
        category: "system",
      });
    }
  };

  const handleDisable2FA = async (password: string) => {
    setTwoFactorSetup((prev) => ({ ...prev, loading: true }));
    try {
      const response = await fetch("/api/auth/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to disable 2FA");
      }

      setTwoFactorStatus({
        enabled: false,
        canEnable: true,
        backupCodesRemaining: null,
        isOAuthUser: false,
      });
      setSecuritySettings((prev) => ({
        ...prev,
        two_factor_enabled: false,
      }));
      setTwoFactorSetup({
        loading: false,
        qrCode: "",
        secret: "",
        backupCodes: [],
        showBackupCodes: false,
        verificationCode: "",
        step: "idle",
        regeneratePassword: "",
        showRegenerateDialog: false,
        disablePassword: "",
        showDisableDialog: false,
        error: "",
      });

      addNotification({
        title: "2FA Disabled",
        message: "Two-factor authentication has been disabled.",
        type: "success",
        category: "system",
      });
    } catch (error: unknown) {
      setTwoFactorSetup((prev) => ({ ...prev, loading: false }));
      const errorMessage =
        error instanceof Error ? error.message : "An error occurred";
      addNotification({
        title: "Disable Failed",
        message: errorMessage,
        type: "error",
        category: "system",
      });
    }
  };

  const handleRegenerateBackupCodes = async (password: string) => {
    setTwoFactorSetup((prev) => ({ ...prev, loading: true }));
    try {
      const response = await fetch("/api/auth/2fa/backup-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to regenerate backup codes");
      }

      const result = await response.json();
      setTwoFactorSetup((prev) => ({
        ...prev,
        loading: false,
        backupCodes: result.data.backupCodes,
        showBackupCodes: true,
        step: "backup",
        showRegenerateDialog: false,
        regeneratePassword: "",
      }));
      setTwoFactorStatus((prev) => ({
        ...prev,
        backupCodesRemaining: 10,
      }));

      addNotification({
        title: "Backup Codes Regenerated",
        message: "New backup codes have been generated. Save them securely!",
        type: "success",
        category: "system",
      });
    } catch (error: unknown) {
      setTwoFactorSetup((prev) => ({ ...prev, loading: false }));
      const errorMessage =
        error instanceof Error ? error.message : "An error occurred";
      addNotification({
        title: "Regeneration Failed",
        message: errorMessage,
        type: "error",
        category: "system",
      });
    }
  };

  const handleDownloadBackupCodes = () => {
    const content = `NNS Enterprise - 2FA Backup Codes
Generated: ${new Date().toISOString()}

Keep these codes in a safe place. Each code can only be used once.

${twoFactorSetup.backupCodes.map((code, i) => `${i + 1}. ${code}`).join("\n")}

If you lose access to your authenticator app, you can use these codes to sign in.
`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nns-backup-codes.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCancel2FASetup = async () => {
    try {
      await fetch("/api/auth/2fa/setup", { method: "DELETE" });
    } catch {
      // Ignore errors
    }
    setTwoFactorSetup({
      loading: false,
      qrCode: "",
      secret: "",
      backupCodes: [],
      showBackupCodes: false,
      verificationCode: "",
      step: "idle",
      regeneratePassword: "",
      showRegenerateDialog: false,
      disablePassword: "",
      showDisableDialog: false,
      error: "",
    });
  };

  // Email Settings Functions (Admin only)
  const handleEmailSettingsUpdate = async (testOnly = false) => {
    setEmailSettings((prev) => ({
      ...prev,
      loading: !testOnly,
      testing: testOnly,
    }));
    try {
      const response = await fetch("/api/settings/email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: emailSettings.provider,
          fromEmail: emailSettings.fromEmail,
          fromName: emailSettings.fromName,
          resendApiKey: emailSettings.resendApiKey,
          smtpHost: emailSettings.smtpHost,
          smtpPort: emailSettings.smtpPort,
          smtpSecure: emailSettings.smtpSecure,
          smtpUser: emailSettings.smtpUser,
          smtpPassword: emailSettings.smtpPassword,
          testOnly,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to update email settings");
      }

      addNotification({
        title: testOnly ? "Test Email" : "Email Settings Updated",
        message: result.message,
        type: result.success ? "success" : "error",
        category: "system",
      });
    } catch (error: any) {
      addNotification({
        title: testOnly ? "Test Failed" : "Update Failed",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setEmailSettings((prev) => ({ ...prev, loading: false, testing: false }));
    }
  };

  const handleExportData = async () => {
    setExportLoading(true);
    try {
      const response = await fetch("/api/settings/export");
      if (!response.ok) {
        throw new Error("Failed to export data");
      }

      const result = await response.json();

      // Convert to JSON and download
      const dataStr = JSON.stringify(result.data, null, 2);
      const dataBlob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `nns-data-export-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      addNotification({
        title: "Data Exported",
        message: `Successfully exported ${Object.values(
          result.recordCounts
        ).reduce((a: any, b: any) => a + b, 0)} records.`,
        type: "success",
        category: "system",
      });
    } catch (error: any) {
      addNotification({
        title: "Export Failed",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setExportLoading(false);
    }
  };

  const previewBackup = async (backup: any, mappings = backupMappings) => {
    setBackupBusy(true); setBackupError(""); setBackupPreview(null); setBackupConfirmed(false);
    try {
      const response = await fetch("/api/settings/import/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...backup, mappings }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not preview this backup.");
      setBackupPreview(result);
      setBackupFile(backup);
    } catch (error) { setBackupError(error instanceof Error ? error.message : "Could not preview this backup."); }
    finally { setBackupBusy(false); }
  };

  const handleBackupFile = async (file?: File) => {
    if (!file) return;
    setBackupMappings({}); setBackupPreview(null); setBackupFile(null); setBackupError("");
    try {
      if (file.size > 50 * 1024 * 1024) throw new Error("Backup files must be 50 MB or smaller.");
      const backup = JSON.parse(await file.text());
      await previewBackup(backup, {});
    } catch (error) { setBackupError(error instanceof Error ? error.message : "Choose a valid NNS JSON backup."); }
  };

  const handleBackupRestore = async () => {
    if (!backupFile || !backupConfirmed || !backupPreview?.ready) return;
    setBackupBusy(true); setBackupError("");
    try {
      const response = await fetch("/api/settings/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...backupFile, mappings: backupMappings, confirm: true }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Restore was not completed.");
      setBackupFile(null); setBackupPreview(null); setBackupConfirmed(false);
      addNotification({ title: "Backup restored", message: `${result.totalImported} records restored. Existing records were preserved.`, type: "success", category: "system" });
    } catch (error) { setBackupError(error instanceof Error ? error.message : "Restore was not completed."); }
    finally { setBackupBusy(false); }
  };

  const addContactNumber = () => {
    setCompanyData((prev) => ({
      ...prev,
      contact_numbers: [...prev.contact_numbers, ""],
    }));
  };

  const removeContactNumber = (index: number) => {
    if (companyData.contact_numbers.length > 1) {
      setCompanyData((prev) => ({
        ...prev,
        contact_numbers: prev.contact_numbers.filter((_, i) => i !== index),
      }));
    }
  };

  const updateContactNumber = (index: number, value: string) => {
    setCompanyData((prev) => ({
      ...prev,
      contact_numbers: prev.contact_numbers.map((num, i) =>
        i === index ? value : num
      ),
    }));
  };

  const handlePricingTierChange = (
    index: number,
    field: string,
    value: number
  ) => {
    setCompanyData((prev) => ({
      ...prev,
      pricing_tiers: prev.pricing_tiers.map((tier, i) =>
        i === index ? { ...tier, [field]: value } : tier
      ),
    }));
  };

  const handleBankDetailsChange = (field: string, value: string) => {
    setCompanyData((prev) => ({
      ...prev,
      bank_details: { ...prev.bank_details, [field]: value },
    }));
  };

  const settingsSections = SETTINGS_SECTIONS.filter(section =>
    !section.roles || section.roles.includes((profile?.role || "").toLowerCase())
  );
  const selectedSection = settingsSections.find(section => section.value === activeTab) || settingsSections[0];

  useEffect(() => {
    if (!loading && profile && !SETTINGS_SECTIONS.some(section =>
      section.value === activeTab && (!section.roles || section.roles.includes((profile.role || "").toLowerCase()))
    )) setActiveTab("profile");
  }, [activeTab, loading, profile]);

  if (!user && !loading) {
    return <AuthWrapper />;
  }

  return (
    <div className='settings-page min-w-0 space-y-4 2xl:space-y-6'>
      {loading ? (
        <PageSkeleton />
      ) : (
        <div className='space-y-4'>
          <Tabs value={selectedSection.value} onValueChange={setActiveTab} orientation="vertical" className="settings-workspace">
            <aside className="settings-navigation">
              <div className="settings-navigation-heading">
                <SettingsIcon className="h-4 w-4 text-primary" />
                <span>Settings</span>
              </div>
              <TabsList aria-label="Settings sections" className="settings-navigation-list">
                {["Personal", "Workspace"].map(group => (
                  <div key={group} className="settings-navigation-group">
                    <p className="settings-navigation-label">{group}</p>
                    {settingsSections.filter(section => section.group === group).map(section => (
                      <TabsTrigger key={section.value} value={section.value} className="settings-navigation-item">
                        <section.icon className="h-4 w-4" />
                        <span>{section.label}</span>
                      </TabsTrigger>
                    ))}
                  </div>
                ))}
              </TabsList>
              <p className="settings-navigation-account">{user?.email}</p>
            </aside>
            <div className="settings-main">
              <div className="settings-section-heading">
                <div className="min-w-0">
                  <h2 className="font-semibold">{selectedSection.label}</h2>
                  <p className="text-xs text-muted-foreground">{selectedSection.description}</p>
                </div>
                {profile?.role && <Badge variant="secondary" className="shrink-0 capitalize">{profile.role}</Badge>}
              </div>
              <div className="settings-mobile-navigation">
                <Select value={selectedSection.value} onValueChange={setActiveTab}>
                  <SelectTrigger aria-label="Settings section"><SelectValue /></SelectTrigger>
                  <SelectContent>{settingsSections.map(section => <SelectItem key={section.value} value={section.value}>{section.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>

            {/* Account details and security shortcuts */}
            <TabsContent value='profile' className='settings-panel min-w-0 space-y-4'>
              <Card>
                <CardHeader><CardTitle>Account details</CardTitle><CardDescription>Your login email and account status. Edit your personal profile from the Profile page.</CardDescription></CardHeader>
                <CardContent className='space-y-4'>
                  <div className='flex flex-wrap items-center gap-3 rounded-xl border bg-muted/30 p-4'><Mail className='h-4 w-4 text-muted-foreground'/><span className='text-sm font-medium'>{user?.email}</span><Badge variant='secondary'>Account email</Badge></div>
                  <Button variant='outline' onClick={() => window.location.assign('/dashboard/profile')}><User className='mr-2 h-4 w-4'/>Open Profile</Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Change authentication email</CardTitle><CardDescription>Your current login email stays active until the new address is verified.</CardDescription></CardHeader>
                <CardContent className='space-y-4'>
                  <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                    <div className='space-y-2'><Label htmlFor='new-auth-email'>New email</Label><Input id='new-auth-email' type='email' value={emailChangeData.newEmail} onChange={(event) => setEmailChangeData({ ...emailChangeData, newEmail: event.target.value })} /></div>
                    <div className='space-y-2'><Label htmlFor='confirm-auth-email'>Confirm new email</Label><Input id='confirm-auth-email' type='email' value={emailChangeData.confirmEmail} onChange={(event) => setEmailChangeData({ ...emailChangeData, confirmEmail: event.target.value })} /></div>
                    <div className='space-y-2'><Label htmlFor='email-change-password'>Current password</Label><Input id='email-change-password' type='password' value={emailChangeData.currentPassword} onChange={(event) => setEmailChangeData({ ...emailChangeData, currentPassword: event.target.value })} placeholder='Required for password accounts' /></div>
                    <div className='space-y-2'><Label htmlFor='email-change-2fa'>2FA code</Label><Input id='email-change-2fa' inputMode='numeric' value={emailChangeData.twoFactorCode} onChange={(event) => setEmailChangeData({ ...emailChangeData, twoFactorCode: event.target.value })} placeholder='Required when 2FA is enabled' /></div>
                  </div>
                  <Button onClick={handleRequestEmailChange} disabled={isLoading}><Mail className='mr-2 h-4 w-4'/>Send verification</Button>
                  {emailChangePending && <p className='break-all rounded-md bg-muted p-3 text-sm text-muted-foreground'>{emailChangePending.startsWith('http') ? <>Development verification link: <a className='underline' href={emailChangePending}>{emailChangePending}</a></> : emailChangePending}</p>}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Company Settings */}
            <TabsContent value='company' className='settings-panel min-w-0 space-y-4'>
              <fieldset disabled={!['admin', 'superadmin'].includes((profile?.role || '').toLowerCase())} className='space-y-6'>
              <Card>
                <CardHeader>
                  <CardTitle className='flex items-center gap-2'>
                    <Building className='h-5 w-5' />
                    Company Information
                  </CardTitle>
                  <CardDescription>
                    Configure company details for invoices and documents
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <div>
                      <Label htmlFor='company_name'>Company Name</Label>
                      <Input
                        id='company_name'
                        value={companyData.company_name}
                        onChange={(e) =>
                          setCompanyData({
                            ...companyData,
                            company_name: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor='registered_number'>
                        Registered Number
                      </Label>
                      <Input
                        id='registered_number'
                        value={companyData.registered_number}
                        onChange={(e) =>
                          setCompanyData({
                            ...companyData,
                            registered_number: e.target.value,
                          })
                        }
                        placeholder='Company registration number'
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor='company_address'>Address</Label>
                    <Textarea
                      id='company_address'
                      value={companyData.address}
                      onChange={(e) =>
                        setCompanyData({
                          ...companyData,
                          address: e.target.value,
                        })
                      }
                      placeholder='Complete company address'
                      rows={3}
                    />
                  </div>

                  <div>
                    <Label htmlFor='website'>Website</Label>
                    <Input
                      id='website'
                      value={companyData.website}
                      onChange={(e) =>
                        setCompanyData({
                          ...companyData,
                          website: e.target.value,
                        })
                      }
                      placeholder='https://www.company.com'
                    />
                  </div>

                  <div>
                    <div className='flex items-center justify-between'>
                      <Label>Contact Numbers</Label>
                      <Button
                        type='button'
                        onClick={addContactNumber}
                        size='sm'
                        variant='outline'
                        className='gap-2'
                      >
                        <Plus className='h-4 w-4' />
                        Add Number
                      </Button>
                    </div>
                    <div className='space-y-2 mt-2'>
                      {companyData.contact_numbers.map((number, index) => (
                        <div key={index} className='flex gap-2'>
                          <Input
                            value={number}
                            onChange={(e) =>
                              updateContactNumber(index, e.target.value)
                            }
                            placeholder='Contact number'
                          />
                          <Button
                            type='button'
                            onClick={() => removeContactNumber(index)}
                            size='sm'
                            variant='outline'
                            disabled={companyData.contact_numbers.length === 1}
                          >
                            <Trash2 className='h-4 w-4' />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className='flex justify-end'>
                    <Button
                      onClick={handleCompanyUpdate}
                      disabled={isLoading}
                      className='transition-all duration-200 hover:scale-105 active:scale-95'
                    >
                      {isLoading ? (
                        <Loader2 className='h-4 w-4 mr-2 animate-spin' />
                      ) : (
                        <Save className='h-4 w-4 mr-2' />
                      )}
                      {isLoading ? "Saving..." : "Save Company Info"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <PricingSchedulePanel canManage={["admin", "superadmin"].includes((profile?.role || "").toLowerCase())} />

              <Card className='hidden'>
                <CardHeader>
                  <CardTitle>Pricing Tiers</CardTitle>
                  <CardDescription>
                    Configure pricing based on cable length
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className='space-y-4'>
                    {companyData.pricing_tiers.map((tier, index) => (
                      <div
                        key={index}
                        className='grid grid-cols-4 gap-4 items-end'
                      >
                        <div>
                          <Label>Min Length (m)</Label>
                          <Input
                            type='number'
                            value={tier.min_length}
                            onChange={(e) =>
                              handlePricingTierChange(
                                index,
                                "min_length",
                                Number.parseInt(e.target.value) || 0
                              )
                            }
                          />
                        </div>
                        <div>
                          <Label>Max Length (m)</Label>
                          <Input
                            type='number'
                            value={
                              tier.max_length === 999999 ? "" : tier.max_length
                            }
                            onChange={(e) =>
                              handlePricingTierChange(
                                index,
                                "max_length",
                                e.target.value
                                  ? Number.parseInt(e.target.value)
                                  : 999999
                              )
                            }
                            placeholder='500+ (leave empty)'
                          />
                        </div>
                        <div>
                          <Label>Rate (LKR)</Label>
                          <Input
                            type='number'
                            value={tier.rate}
                            onChange={(e) =>
                              handlePricingTierChange(
                                index,
                                "rate",
                                Number.parseInt(e.target.value) || 0
                              )
                            }
                          />
                        </div>
                        <div className='text-sm text-muted-foreground'>
                          {tier.min_length}–
                          {tier.max_length === 999999
                            ? "500+"
                            : tier.max_length}
                          m: LKR {tier.rate}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className='flex items-center gap-2'>
                    <CreditCard className='h-5 w-5' />
                    Bank Details
                  </CardTitle>
                  <CardDescription>
                    Configure bank information for invoices
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <div>
                      <Label htmlFor='bank_name'>Bank Name</Label>
                      <Input
                        id='bank_name'
                        value={companyData.bank_details.bank_name}
                        onChange={(e) =>
                          handleBankDetailsChange("bank_name", e.target.value)
                        }
                        placeholder='e.g., Sampath Bank PLC'
                      />
                    </div>
                    <div>
                      <Label htmlFor='account_title'>Account Title</Label>
                      <Input
                        id='account_title'
                        value={companyData.bank_details.account_title}
                        onChange={(e) =>
                          handleBankDetailsChange(
                            "account_title",
                            e.target.value
                          )
                        }
                        placeholder='Account holder name'
                      />
                    </div>
                    <div>
                      <Label htmlFor='account_number'>Account Number</Label>
                      <Input
                        id='account_number'
                        value={companyData.bank_details.account_number}
                        onChange={(e) =>
                          handleBankDetailsChange(
                            "account_number",
                            e.target.value
                          )
                        }
                        placeholder='Bank account number'
                      />
                    </div>
                    <div>
                      <Label htmlFor='branch_code'>Branch Code</Label>
                      <Input
                        id='branch_code'
                        value={companyData.bank_details.branch_code}
                        onChange={(e) =>
                          handleBankDetailsChange("branch_code", e.target.value)
                        }
                        placeholder='Branch code'
                      />
                    </div>
                    <div className='md:col-span-2'>
                      <Label htmlFor='iban'>IBAN</Label>
                      <Input
                        id='iban'
                        value={companyData.bank_details.iban}
                        onChange={(e) =>
                          handleBankDetailsChange("iban", e.target.value)
                        }
                        placeholder='PK36SCBL0000001123456702'
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
              </fieldset>
            </TabsContent>

            {/* Notification Settings */}
            <TabsContent value='notifications' className='settings-panel min-w-0 space-y-4'>
              <Card>
                <CardHeader className='pb-3'>
                  <CardTitle>Notification Preferences</CardTitle>
                  <CardDescription>Choose which operational email updates you want. Administrator-disabled categories cannot be delivered, even when enabled here.</CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  {!adminEmailPreferenceState.updatesEnabled && <div className='rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground'>Email updates are currently paused by an administrator. Your preferences are saved and will apply if delivery is re-enabled.</div>}
                  <div className='grid gap-3 sm:grid-cols-2'>
                    {EMAIL_UPDATE_OPTIONS.map(([key, label, description]) => (
                      <div key={key} className='settings-preference-row'>
                        <div className='space-y-1'>
                          <Label>{label}</Label>
                          <p className='text-xs leading-relaxed text-muted-foreground'>{description}</p>
                          {adminEmailPreferenceState.disabledCategories.includes(key) && <p className='text-xs font-medium text-amber-700 dark:text-amber-300'>Disabled by an administrator; this preference is saved for when it is re-enabled.</p>}
                        </div>
                        <Switch
                          checked={notificationSettings[key]}
                          onCheckedChange={(checked) => setNotificationSettings((current) => ({ ...current, [key]: checked }))}
                          aria-label={label}
                        />
                      </div>
                    ))}
                    <div className='flex min-h-20 items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4 sm:col-span-2'>
                      <div className='space-y-1'><Label>All email updates</Label><p className='text-xs leading-relaxed text-muted-foreground'>Pause or resume all non-essential app updates for your account. Security and requested verification emails are unaffected.</p></div>
                      <Switch checked={notificationSettings.email_notifications} onCheckedChange={(checked) => setNotificationSettings((current) => ({ ...current, email_notifications: checked }))} aria-label="All email updates" />
                    </div>
                  </div>
                  <div className='flex justify-end'>
                    <Button
                      onClick={handleNotificationUpdate}
                      className='transition-all duration-200 hover:scale-105 active:scale-95'
                    >
                      <Save className='h-4 w-4 mr-2' />
                      Save Preferences
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <BrowserPushSettings />
            </TabsContent>

            {/* Security Settings */}
            <TabsContent value='security' className='settings-panel min-w-0 space-y-4'>
              <Card>
                <CardHeader>
                  <CardTitle>Password & Authentication</CardTitle>
                  <CardDescription>
                    Manage your password and authentication settings
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  {isOAuthUser ? (
                    <div className='p-4 border rounded-lg bg-muted'>
                      <p className='text-sm text-muted-foreground'>
                        You signed in with Google. Password changes are not
                        available for OAuth accounts.
                      </p>
                    </div>
                  ) : (
                    <div className='space-y-4'>
                      <div>
                        <Label htmlFor='current_password'>
                          Current Password
                        </Label>
                        <div className='relative'>
                          <Input
                            id='current_password'
                            type={showPassword ? "text" : "password"}
                            value={passwordData.currentPassword}
                            onChange={(e) =>
                              setPasswordData({
                                ...passwordData,
                                currentPassword: e.target.value,
                              })
                            }
                            placeholder='Enter current password'
                          />
                          <Button
                            type='button'
                            variant='ghost'
                            size='sm'
                            className='absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent'
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? (
                              <EyeOff className='h-4 w-4' />
                            ) : (
                              <Eye className='h-4 w-4' />
                            )}
                          </Button>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor='new_password'>New Password</Label>
                        <Input
                          id='new_password'
                          type='password'
                          value={passwordData.newPassword}
                          onChange={(e) =>
                            setPasswordData({
                              ...passwordData,
                              newPassword: e.target.value,
                            })
                          }
                          placeholder='Enter new password (min 8 characters)'
                        />
                      </div>

                      <div>
                        <Label htmlFor='confirm_password'>
                          Confirm New Password
                        </Label>
                        <Input
                          id='confirm_password'
                          type='password'
                          value={passwordData.confirmPassword}
                          onChange={(e) =>
                            setPasswordData({
                              ...passwordData,
                              confirmPassword: e.target.value,
                            })
                          }
                          placeholder='Confirm new password'
                        />
                      </div>

                      <Button
                        onClick={handlePasswordChange}
                        disabled={isLoading}
                        className='transition-all duration-200 hover:scale-105'
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className='h-4 w-4 mr-2 animate-spin' />
                            Updating...
                          </>
                        ) : (
                          "Update Password"
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Two-Factor Authentication Card */}
              <Card>
                <CardHeader>
                  <CardTitle className='flex items-center gap-2'>
                    <Smartphone className='h-5 w-5' />
                    Two-Factor Authentication
                  </CardTitle>
                  <CardDescription>
                    Add an extra layer of security using an authenticator app
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  {twoFactorStatus.enabled ? (
                    // 2FA is enabled - show status and management options
                    <div className='space-y-4'>
                      <div className='flex items-center gap-2 p-4 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg animate-in slide-in-from-left duration-500'>
                        <CheckCircle className='h-5 w-5 text-green-600 animate-in zoom-in duration-300 delay-150' />
                        <span className='text-green-700 dark:text-green-300 font-medium'>
                          Two-factor authentication is enabled
                        </span>
                      </div>

                      <div className='flex items-center justify-between p-4 border rounded-lg'>
                        <div>
                          <p className='font-medium'>Backup Codes</p>
                          <p className='text-sm text-muted-foreground'>
                            {twoFactorStatus.backupCodesRemaining} of 10 backup
                            codes remaining
                          </p>
                        </div>
                        <Button
                          variant='outline'
                          onClick={() =>
                            setTwoFactorSetup((prev) => ({
                              ...prev,
                              showRegenerateDialog: true,
                            }))
                          }
                          disabled={twoFactorSetup.loading}
                          className='transition-all duration-200 hover:scale-105 active:scale-95'
                        >
                          {twoFactorSetup.loading ? (
                            <Loader2 className='h-4 w-4 animate-spin mr-2' />
                          ) : (
                            <RefreshCw className='h-4 w-4 mr-2 transition-transform hover:rotate-180 duration-300' />
                          )}
                          Regenerate Codes
                        </Button>
                      </div>

                      {/* Regenerate Backup Codes Dialog */}
                      {twoFactorSetup.showRegenerateDialog && (
                        <div className='p-4 border rounded-lg space-y-3 bg-muted/50 animate-in slide-in-from-top duration-300'>
                          <p className='text-sm font-medium'>
                            Confirm your password to regenerate backup codes
                          </p>
                          <Input
                            type='password'
                            value={twoFactorSetup.regeneratePassword}
                            onChange={(e) =>
                              setTwoFactorSetup((prev) => ({
                                ...prev,
                                regeneratePassword: e.target.value,
                              }))
                            }
                            placeholder='Enter your password'
                          />
                          <div className='flex gap-2'>
                            <Button
                              variant='outline'
                              size='sm'
                              onClick={() =>
                                setTwoFactorSetup((prev) => ({
                                  ...prev,
                                  showRegenerateDialog: false,
                                  regeneratePassword: "",
                                }))
                              }
                            >
                              Cancel
                            </Button>
                            <Button
                              size='sm'
                              onClick={() =>
                                handleRegenerateBackupCodes(
                                  twoFactorSetup.regeneratePassword
                                )
                              }
                              disabled={
                                !twoFactorSetup.regeneratePassword ||
                                twoFactorSetup.loading
                              }
                            >
                              {twoFactorSetup.loading ? (
                                <Loader2 className='h-4 w-4 animate-spin mr-2' />
                              ) : null}
                              Confirm
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Show newly regenerated backup codes */}
                      {twoFactorSetup.backupCodes.length > 0 && (
                        <div className='p-4 border border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-950 rounded-lg space-y-3 animate-in slide-in-from-bottom duration-500'>
                          <div className='flex items-center gap-2'>
                            <AlertTriangle className='h-5 w-5 text-yellow-600 animate-pulse' />
                            <p className='font-medium text-yellow-700 dark:text-yellow-300'>
                              New Backup Codes Generated
                            </p>
                          </div>
                          <p className='text-sm text-yellow-600 dark:text-yellow-400'>
                            Save these codes in a secure location. They will
                            only be shown once.
                          </p>
                          <div className='grid grid-cols-2 gap-2 p-3 bg-white dark:bg-gray-900 rounded border font-mono text-sm'>
                            {twoFactorSetup.backupCodes.map((code, index) => (
                              <div key={index} className='p-1'>
                                {code}
                              </div>
                            ))}
                          </div>
                          <div className='flex gap-2'>
                            <Button
                              variant='outline'
                              size='sm'
                              onClick={() => {
                                navigator.clipboard.writeText(
                                  twoFactorSetup.backupCodes.join("\n")
                                );
                                toast({
                                  title: "Copied to clipboard",
                                  description:
                                    "Backup codes copied successfully",
                                });
                              }}
                              className='transition-all duration-200 hover:scale-105 active:scale-95'
                            >
                              <Copy className='h-4 w-4 mr-2' />
                              Copy Codes
                            </Button>
                            <Button
                              variant='outline'
                              size='sm'
                              onClick={handleDownloadBackupCodes}
                              className='transition-all duration-200 hover:scale-105 active:scale-95'
                            >
                              <Download className='h-4 w-4 mr-2' />
                              Download
                            </Button>
                          </div>
                        </div>
                      )}

                      <div className='pt-4 border-t space-y-3'>
                        <Button
                          variant='destructive'
                          onClick={() =>
                            setTwoFactorSetup((prev) => ({
                              ...prev,
                              showDisableDialog: true,
                            }))
                          }
                          disabled={twoFactorSetup.loading}
                          className='transition-all duration-200 hover:scale-105 active:scale-95'
                        >
                          Disable Two-Factor Authentication
                        </Button>

                        {/* Disable 2FA Dialog */}
                        {twoFactorSetup.showDisableDialog && (
                          <div className='p-4 border border-destructive/50 rounded-lg space-y-3 bg-destructive/5 animate-in slide-in-from-bottom duration-300'>
                            <p className='text-sm font-medium text-destructive'>
                              This will remove the extra security from your
                              account
                            </p>
                            <Input
                              type='password'
                              value={twoFactorSetup.disablePassword}
                              onChange={(e) =>
                                setTwoFactorSetup((prev) => ({
                                  ...prev,
                                  disablePassword: e.target.value,
                                }))
                              }
                              placeholder='Enter your password to confirm'
                            />
                            <div className='flex gap-2'>
                              <Button
                                variant='outline'
                                size='sm'
                                onClick={() =>
                                  setTwoFactorSetup((prev) => ({
                                    ...prev,
                                    showDisableDialog: false,
                                    disablePassword: "",
                                  }))
                                }
                              >
                                Cancel
                              </Button>
                              <Button
                                variant='destructive'
                                size='sm'
                                onClick={() =>
                                  handleDisable2FA(
                                    twoFactorSetup.disablePassword
                                  )
                                }
                                disabled={
                                  !twoFactorSetup.disablePassword ||
                                  twoFactorSetup.loading
                                }
                              >
                                {twoFactorSetup.loading ? (
                                  <Loader2 className='h-4 w-4 animate-spin mr-2' />
                                ) : null}
                                Disable 2FA
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : twoFactorSetup.step === "idle" ? (
                    // 2FA not enabled and not setting up - show enable button
                    <div className='space-y-4'>
                      <p className='text-sm text-muted-foreground'>
                        Two-factor authentication adds an additional layer of
                        security to your account by requiring a code from your
                        authenticator app when signing in.
                      </p>
                      {!twoFactorStatus.canEnable && (
                        <div className='p-3 bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg'>
                          <p className='text-sm text-yellow-700 dark:text-yellow-300'>
                            You need to set a password before enabling
                            two-factor authentication.
                          </p>
                        </div>
                      )}
                      <Button
                        onClick={handleSetup2FA}
                        disabled={
                          !twoFactorStatus.canEnable || twoFactorSetup.loading
                        }
                        className='transition-all duration-200 hover:scale-105 active:scale-95'
                      >
                        {twoFactorSetup.loading ? (
                          <Loader2 className='h-4 w-4 animate-spin mr-2' />
                        ) : (
                          <Key className='h-4 w-4 mr-2' />
                        )}
                        Enable Two-Factor Authentication
                      </Button>
                    </div>
                  ) : twoFactorSetup.step === "qr" ? (
                    // Step 1: Show QR code
                    <div className='space-y-4 animate-in slide-in-from-bottom-4 duration-500'>
                      <div className='p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg'>
                        <p className='text-sm text-blue-700 dark:text-blue-300'>
                          <strong>Step 1:</strong> Scan this QR code with your
                          authenticator app (Google Authenticator, Authy, etc.)
                        </p>
                      </div>

                      <div className='flex justify-center p-4 bg-white rounded-lg animate-in zoom-in-50 duration-500 delay-100'>
                        {twoFactorSetup.qrCode && (
                          <img
                            src={twoFactorSetup.qrCode}
                            alt='2FA QR Code'
                            className='w-48 h-48'
                          />
                        )}
                      </div>

                      <div className='p-3 bg-gray-50 dark:bg-gray-900 rounded-lg'>
                        <p className='text-xs text-muted-foreground mb-1'>
                          Can&apos;t scan? Enter this code manually:
                        </p>
                        <div className='flex items-center gap-2'>
                          <code className='flex-1 p-2 bg-white dark:bg-gray-800 border rounded font-mono text-sm break-all'>
                            {twoFactorSetup.secret}
                          </code>
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() => {
                              navigator.clipboard.writeText(
                                twoFactorSetup.secret
                              );
                              toast({ title: "Secret copied to clipboard" });
                            }}
                          >
                            <Copy className='h-4 w-4' />
                          </Button>
                        </div>
                      </div>

                      <div className='space-y-2'>
                        <Label htmlFor='verify_code'>
                          <strong>Step 2:</strong> Enter the 6-digit code from
                          your app
                        </Label>
                        <Input
                          id='verify_code'
                          type='text'
                          inputMode='numeric'
                          pattern='[0-9]*'
                          maxLength={6}
                          value={twoFactorSetup.verificationCode}
                          onChange={(e) =>
                            setTwoFactorSetup({
                              ...twoFactorSetup,
                              verificationCode: e.target.value.replace(
                                /\D/g,
                                ""
                              ),
                            })
                          }
                          placeholder='Enter 6-digit code'
                          className='font-mono text-center text-lg tracking-widest'
                        />
                        {twoFactorSetup.error && (
                          <p className='text-sm text-red-500'>
                            {twoFactorSetup.error}
                          </p>
                        )}
                      </div>

                      <div className='flex gap-2'>
                        <Button
                          variant='outline'
                          onClick={handleCancel2FASetup}
                          disabled={twoFactorSetup.loading}
                          className='transition-all duration-200 hover:scale-105 active:scale-95'
                        >
                          Cancel
                        </Button>
                        <Button
                          onClick={handleVerify2FA}
                          disabled={
                            twoFactorSetup.verificationCode.length !== 6 ||
                            twoFactorSetup.loading
                          }
                          className='transition-all duration-200 hover:scale-105 active:scale-95'
                        >
                          {twoFactorSetup.loading ? (
                            <Loader2 className='h-4 w-4 animate-spin mr-2' />
                          ) : null}
                          Verify & Enable
                        </Button>
                      </div>
                    </div>
                  ) : twoFactorSetup.step === "backup" ? (
                    // Step 2: Show backup codes
                    <div className='space-y-4'>
                      <div className='flex items-center gap-2 p-4 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg'>
                        <CheckCircle className='h-5 w-5 text-green-600' />
                        <span className='text-green-700 dark:text-green-300 font-medium'>
                          Two-factor authentication enabled successfully!
                        </span>
                      </div>

                      <div className='p-4 border border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-950 rounded-lg space-y-3'>
                        <div className='flex items-center gap-2'>
                          <AlertTriangle className='h-5 w-5 text-yellow-600' />
                          <p className='font-medium text-yellow-700 dark:text-yellow-300'>
                            Save Your Backup Codes
                          </p>
                        </div>
                        <p className='text-sm text-yellow-600 dark:text-yellow-400'>
                          These codes can be used to access your account if you
                          lose your authenticator device. Each code can only be
                          used once. Store them in a secure location.
                        </p>
                        <div className='grid grid-cols-2 gap-2 p-3 bg-white dark:bg-gray-900 rounded border font-mono text-sm'>
                          {twoFactorSetup.backupCodes.map((code, index) => (
                            <div key={index} className='p-1'>
                              {code}
                            </div>
                          ))}
                        </div>
                        <div className='flex gap-2'>
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() => {
                              navigator.clipboard.writeText(
                                twoFactorSetup.backupCodes.join("\n")
                              );
                              toast({ title: "Copied to clipboard" });
                            }}
                            className='transition-all duration-200 hover:scale-105 active:scale-95'
                          >
                            <Copy className='h-4 w-4 mr-2' />
                            Copy Codes
                          </Button>
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={handleDownloadBackupCodes}
                            className='transition-all duration-200 hover:scale-105 active:scale-95'
                          >
                            <Download className='h-4 w-4 mr-2' />
                            Download
                          </Button>
                        </div>
                      </div>

                      <Button
                        onClick={() => {
                          setTwoFactorSetup({
                            step: "idle",
                            qrCode: "",
                            secret: "",
                            backupCodes: [],
                            showBackupCodes: false,
                            verificationCode: "",
                            loading: false,
                            error: "",
                            regeneratePassword: "",
                            showRegenerateDialog: false,
                            disablePassword: "",
                            showDisableDialog: false,
                          });
                          fetch2FAStatus();
                        }}
                        className='transition-all duration-200 hover:scale-105 active:scale-95'
                      >
                        Done
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Security Preferences</CardTitle>
                  <CardDescription>
                    Configure additional security settings
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-6'>
                  <div className='flex items-center justify-between'>
                    <div className='space-y-0.5'>
                      <Label>Login Alerts</Label>
                      <p className='text-sm text-muted-foreground'>
                        Get notified when someone logs into your account
                      </p>
                    </div>
                    <Switch
                      checked={securitySettings.login_alerts}
                      onCheckedChange={(checked) =>
                        setSecuritySettings({
                          ...securitySettings,
                          login_alerts: checked,
                        })
                      }
                    />
                  </div>

                  <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <div>
                      <Label htmlFor='session_timeout'>
                        Session Timeout (minutes)
                      </Label>
                      <Select
                        value={securitySettings.session_timeout}
                        onValueChange={(value) =>
                          setSecuritySettings({
                            ...securitySettings,
                            session_timeout: value,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value='15'>15 minutes</SelectItem>
                          <SelectItem value='30'>30 minutes</SelectItem>
                          <SelectItem value='60'>1 hour</SelectItem>
                          <SelectItem value='120'>2 hours</SelectItem>
                          <SelectItem value='480'>8 hours</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor='password_expiry'>
                        Password Expiry (days)
                      </Label>
                      <Select
                        value={securitySettings.password_expiry}
                        onValueChange={(value) =>
                          setSecuritySettings({
                            ...securitySettings,
                            password_expiry: value,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value='30'>30 days</SelectItem>
                          <SelectItem value='60'>60 days</SelectItem>
                          <SelectItem value='90'>90 days</SelectItem>
                          <SelectItem value='180'>180 days</SelectItem>
                          <SelectItem value='365'>1 year</SelectItem>
                          <SelectItem value='0'>Never</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className='flex justify-end'>
                    <Button
                      onClick={handleSecurityUpdate}
                      className='transition-all duration-200 hover:scale-105 active:scale-95'
                    >
                      <Save className='h-4 w-4 mr-2' />
                      Save Security Settings
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Appearance Settings */}
            <TabsContent value='appearance' className='settings-panel min-w-0 space-y-4'>
              <Card>
                <CardHeader>
                  <CardTitle>Theme Preferences</CardTitle>
                  <CardDescription>
                    Customize the appearance of your dashboard
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" role="group" aria-label="Dashboard theme">
                    {[
                      { value: "light", label: "Light", icon: Sun, detail: "A bright workspace" },
                      { value: "dark", label: "Dark", icon: Moon, detail: "Comfortable in low light" },
                      { value: "system", label: "System", icon: Monitor, detail: "Follow your device" },
                    ].map(option => (
                      <Button key={option.value} type="button" variant="outline" aria-pressed={theme === option.value} onClick={() => setTheme(option.value)} className="settings-theme-option">
                        <option.icon className="h-4 w-4" />
                        <span className="min-w-0 flex-1"><span className="block font-medium">{option.label}</span><span className="block text-[11px] font-normal text-muted-foreground">{option.detail}</span></span>
                        {theme === option.value && <CheckCircle className="h-4 w-4 text-primary" />}
                      </Button>
                    ))}
                  </div>

                </CardContent>
              </Card>
            </TabsContent>

            {/* Data Management */}
            <TabsContent value='data' className='settings-panel min-w-0 space-y-4'>
              <Card>
                <CardHeader>
                  <CardTitle>Data Export & Import</CardTitle>
                  <CardDescription>
                    Manage your data exports and imports
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <Button
                      variant='outline'
                      className='settings-backup-action'
                      onClick={handleExportData}
                      disabled={exportLoading}
                    >
                      <Download className='h-6 w-6' />
                      {exportLoading ? "Exporting..." : "Export All Data"}
                    </Button>
                    {['admin', 'superadmin'].includes((profile?.role || '').toLowerCase()) && <Button variant='outline' className='settings-backup-action' onClick={() => backupInputRef.current?.click()} disabled={backupBusy}><Upload className='h-6 w-6' />{backupBusy ? 'Preparing restore…' : 'Choose backup to restore'}</Button>}
                    <input ref={backupInputRef} type='file' accept='.json,application/json' className='hidden' onChange={(event) => { void handleBackupFile(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                  </div>
                  <p className='text-sm text-muted-foreground'>
                    {["admin", "superadmin"].includes((profile?.role || "").toLowerCase())
                      ? "Administrators can export portable business data and restore a versioned NNS backup. Credentials and external connections are never included."
                      : (profile?.role || "").toLowerCase() === "moderator"
                      ? "As a moderator, you can export operational data (lines, tasks, inventory)."
                      : "You can export your personal data including profile and assigned tasks."}
                  </p>
                </CardContent>
              </Card>

              {backupError && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{backupError}</p>}
              {backupPreview && <Card>
                <CardHeader><CardTitle>Review backup restore</CardTitle><CardDescription>Nothing changes until you confirm. Existing records are preserved.</CardDescription></CardHeader>
                <CardContent className="space-y-4">
                  <div className="max-h-64 overflow-auto rounded-lg border"><table className="w-full text-sm"><thead className="sticky top-0 bg-muted"><tr><th className="p-2 text-left">Section</th><th className="p-2 text-right">Backup</th><th className="p-2 text-right">Existing</th><th className="p-2 text-right">To add</th></tr></thead><tbody>{Object.entries(backupPreview.datasets || {}).filter(([, value]: any) => value.backup > 0).map(([name, value]: any) => <tr key={name} className="border-t"><td className="p-2">{name.replace(/([A-Z])/g, " $1")}</td><td className="p-2 text-right">{value.backup}</td><td className="p-2 text-right">{value.existing}</td><td className="p-2 text-right">{value.new}</td></tr>)}</tbody></table></div>
                  {(backupPreview.requiredMappings || []).length > 0 && <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3"><p className="text-sm font-medium">Link backup records to existing accounts</p>{backupPreview.requiredMappings.map((source: any) => <div key={source.id} className="grid gap-2 sm:grid-cols-2 sm:items-center"><span className="text-sm">{source.fullName || source.email} <span className="text-muted-foreground">({source.email})</span></span><select className="h-10 rounded-md border bg-background px-3 text-sm" value={backupMappings[source.id] || ""} onChange={(event) => { const next = { ...backupMappings, [source.id]: event.target.value }; setBackupMappings(next); void previewBackup(backupFile, next); }}><option value="">Choose existing account…</option>{backupPreview.availableAccounts.map((target: any) => <option key={target.id} value={target.id}>{target.fullName || target.email} · {target.email} · {target.role}</option>)}</select></div>)}</div>}
                  <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">{(backupPreview.warnings || []).map((warning: string) => <li key={warning}>{warning}</li>)}</ul>
                  {backupPreview.ready && <label className="flex items-start gap-2 rounded-lg border p-3 text-sm"><input type="checkbox" checked={backupConfirmed} onChange={(event) => setBackupConfirmed(event.target.checked)} className="mt-1" />I reviewed this backup and confirm restoring it into this NNS installation.</label>}
                  <Button onClick={handleBackupRestore} disabled={backupBusy || !backupPreview.ready || !backupConfirmed}>{backupBusy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Restoring…</> : "Confirm and restore backup"}</Button>
                </CardContent>
              </Card>}
            </TabsContent>

            {/* Email Settings - Admin/Moderator Only */}
            {["admin", "superadmin"].includes(
              (profile?.role || "").toLowerCase()
            ) && (
              <TabsContent value='email' className='settings-panel min-w-0 space-y-4'>
                <Card>
                  <CardHeader>
                    <CardTitle>Administrator email delivery controls</CardTitle>
                    <CardDescription>Pause all non-essential update email or disable selected categories for every recipient. These controls override individual profile preferences. Security and account verification messages remain available.</CardDescription>
                  </CardHeader>
                  <CardContent className='space-y-4'>
                    <div className='flex items-center justify-between gap-4 rounded-xl border p-4'>
                      <div><Label>Allow email updates</Label><p className='mt-1 text-sm text-muted-foreground'>Master switch for operational and notification emails.</p></div>
                      <Switch checked={emailPolicySettings.updatesEnabled} onCheckedChange={(checked) => setEmailPolicySettings((current) => ({ ...current, updatesEnabled: checked }))} aria-label="Allow email updates" />
                    </div>
                    <div className='grid gap-3 sm:grid-cols-2'>
                      {EMAIL_UPDATE_OPTIONS.map(([key, label, description]) => (
                        <div key={key} className='settings-preference-row'>
                          <div className='space-y-1'><Label>{label}</Label><p className='text-xs leading-relaxed text-muted-foreground'>{description}</p></div>
                          <Switch checked={emailPolicySettings.categories[key]} onCheckedChange={(checked) => setEmailPolicySettings((current) => ({ ...current, categories: { ...current.categories, [key]: checked } }))} aria-label={`Allow ${label}`} />
                        </div>
                      ))}
                    </div>
                    <div className='flex justify-end'><Button onClick={saveEmailPolicySettings} disabled={emailPolicySaving}>{emailPolicySaving ? <><Loader2 className='mr-2 h-4 w-4 animate-spin' />Saving…</> : <><Save className='mr-2 h-4 w-4' />Save delivery controls</>}</Button></div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className='flex items-center gap-2'>
                      <Mail className='h-5 w-5' />
                      Email Provider Configuration
                    </CardTitle>
                    <CardDescription>
                      Configure the email provider for system notifications and
                      alerts
                    </CardDescription>
                  </CardHeader>
                  <CardContent className='space-y-6'>
                    {/* Provider Selection */}
                    <div className='space-y-3'>
                      <Label>Email Provider</Label>
                      <div className='grid grid-cols-2 gap-4'>
                        <div
                          className={`p-4 border rounded-lg cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-md ${
                            emailSettings.provider === "resend"
                              ? "border-primary bg-primary/5"
                              : "hover:border-muted-foreground/50"
                          }`}
                          onClick={() =>
                            setEmailSettings({
                              ...emailSettings,
                              provider: "resend",
                            })
                          }
                        >
                          <div className='flex items-center gap-2'>
                            <div
                              className={`w-4 h-4 rounded-full border-2 ${
                                emailSettings.provider === "resend"
                                  ? "border-primary bg-primary"
                                  : "border-muted-foreground"
                              }`}
                            />
                            <span className='font-medium'>Resend</span>
                          </div>
                          <p className='text-sm text-muted-foreground mt-1 ml-6'>
                            Modern email API service
                          </p>
                        </div>
                        <div
                          className={`p-4 border rounded-lg cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-md ${
                            emailSettings.provider === "smtp"
                              ? "border-primary bg-primary/5"
                              : "hover:border-muted-foreground/50"
                          }`}
                          onClick={() =>
                            setEmailSettings({
                              ...emailSettings,
                              provider: "smtp",
                            })
                          }
                        >
                          <div className='flex items-center gap-2'>
                            <div
                              className={`w-4 h-4 rounded-full border-2 ${
                                emailSettings.provider === "smtp"
                                  ? "border-primary bg-primary"
                                  : "border-muted-foreground"
                              }`}
                            />
                            <span className='font-medium'>SMTP</span>
                          </div>
                          <p className='text-sm text-muted-foreground mt-1 ml-6'>
                            Traditional email server
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Resend Settings */}
                    {emailSettings.provider === "resend" && (
                      <div className='space-y-4 p-4 border rounded-lg animate-in slide-in-from-bottom-4 duration-500'>
                        <h4 className='font-medium'>
                          Resend API Configuration
                        </h4>
                        <div>
                          <Label htmlFor='resend_api_key'>API Key</Label>
                          <Input
                            id='resend_api_key'
                            type='password'
                            value={emailSettings.resendApiKey}
                            onChange={(e) =>
                              setEmailSettings({
                                ...emailSettings,
                                resendApiKey: e.target.value,
                              })
                            }
                            placeholder='re_xxxxxxxxxxxxxxxxxxxxxxxxx'
                          />
                          <p className='text-xs text-muted-foreground mt-1'>
                            Get your API key from{" "}
                            <a
                              href='https://resend.com/api-keys'
                              target='_blank'
                              rel='noopener noreferrer'
                              className='text-primary hover:underline'
                            >
                              resend.com/api-keys
                            </a>
                          </p>
                        </div>
                      </div>
                    )}

                    {/* SMTP Settings */}
                    {emailSettings.provider === "smtp" && (
                      <div className='space-y-4 p-4 border rounded-lg animate-in slide-in-from-bottom-4 duration-500'>
                        <h4 className='font-medium'>SMTP Configuration</h4>
                        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                          <div>
                            <Label htmlFor='smtp_host'>SMTP Host</Label>
                            <Input
                              id='smtp_host'
                              value={emailSettings.smtpHost}
                              onChange={(e) =>
                                setEmailSettings({
                                  ...emailSettings,
                                  smtpHost: e.target.value,
                                })
                              }
                              placeholder='smtp.example.com'
                            />
                          </div>
                          <div>
                            <Label htmlFor='smtp_port'>SMTP Port</Label>
                            <Input
                              id='smtp_port'
                              type='number'
                              value={emailSettings.smtpPort}
                              onChange={(e) =>
                                setEmailSettings({
                                  ...emailSettings,
                                  smtpPort: parseInt(e.target.value) || 587,
                                })
                              }
                              placeholder='587'
                            />
                          </div>
                          <div>
                            <Label htmlFor='smtp_user'>SMTP Username</Label>
                            <Input
                              id='smtp_user'
                              value={emailSettings.smtpUser}
                              onChange={(e) =>
                                setEmailSettings({
                                  ...emailSettings,
                                  smtpUser: e.target.value,
                                })
                              }
                              placeholder='your-email@example.com'
                            />
                          </div>
                          <div>
                            <Label htmlFor='smtp_password'>SMTP Password</Label>
                            <Input
                              id='smtp_password'
                              type='password'
                              value={emailSettings.smtpPassword}
                              onChange={(e) =>
                                setEmailSettings({
                                  ...emailSettings,
                                  smtpPassword: e.target.value,
                                })
                              }
                              placeholder='App password or SMTP password'
                            />
                          </div>
                        </div>
                        <div className='flex items-center gap-2'>
                          <Switch
                            checked={emailSettings.smtpSecure}
                            onCheckedChange={(checked) =>
                              setEmailSettings({
                                ...emailSettings,
                                smtpSecure: checked,
                              })
                            }
                          />
                          <Label>Use SSL/TLS</Label>
                        </div>
                      </div>
                    )}

                    {/* From Email Settings */}
                    <div className='space-y-4 p-4 border rounded-lg'>
                      <h4 className='font-medium'>Sender Information</h4>
                      <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                        <div>
                          <Label htmlFor='from_email'>From Email</Label>
                          <Input
                            id='from_email'
                            type='email'
                            value={emailSettings.fromEmail}
                            onChange={(e) =>
                              setEmailSettings({
                                ...emailSettings,
                                fromEmail: e.target.value,
                              })
                            }
                            placeholder='noreply@yourdomain.com'
                          />
                        </div>
                        <div>
                          <Label htmlFor='from_name'>From Name</Label>
                          <Input
                            id='from_name'
                            value={emailSettings.fromName}
                            onChange={(e) =>
                              setEmailSettings({
                                ...emailSettings,
                                fromName: e.target.value,
                              })
                            }
                            placeholder='NNS System'
                          />
                        </div>
                      </div>
                    </div>

                    <div className='rounded-lg border border-primary/20 bg-primary/[0.035] p-4'>
                      <h4 className='font-medium text-primary'>Improve inbox delivery</h4>
                      <p className='mt-1 text-sm text-muted-foreground'>A polished layout helps recipients recognize NNS, but it cannot by itself prevent spam placement. Authenticate the sender domain with the provider you selected.</p>
                      <ol className='mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground'>
                        <li>Verify your sender domain in Resend, or use an SMTP provider that authorizes your domain.</li>
                        <li>Publish the exact SPF and DKIM DNS records supplied by that provider. Avoid creating duplicate SPF records.</li>
                        <li>Publish a DMARC record for the sender domain and align its policy with your organization’s mail setup.</li>
                        <li>Keep the From Email on the verified domain, send a test to your inbox, and inspect the message headers for SPF, DKIM, and DMARC pass results.</li>
                      </ol>
                      <p className='mt-3 text-xs text-muted-foreground'>DNS records must be added with your domain host or email provider. Delivery still depends on recipient filtering and sender reputation.</p>
                    </div>

                    {/* Test Email */}
                    <div className='p-4 border rounded-lg bg-muted/50'>
                      <div className='flex items-center justify-between'>
                        <div>
                          <h4 className='font-medium'>
                            Test Email Configuration
                          </h4>
                          <p className='text-sm text-muted-foreground'>
                            {user?.email ? `A test message will be sent to ${user.email}.` : "A test message will be sent to your signed-in account email."}
                          </p>
                        </div>
                        <Button
                          variant='outline'
                          disabled={emailSettings.testing}
                          onClick={async () => {
                            if (emailSettings.testing) return;
                            setEmailSettings((prev) => ({ ...prev, testing: true }));
                            try {
                              const res = await fetch(
                                "/api/settings/email/test",
                                {
                                  method: "POST",
                                }
                              );
                              const data = await res.json();
                              if (res.ok) {
                                toast({
                                  title: "Test email sent",
                                  description: `Sent to ${data.sentTo || user?.email || "your account email"}${data.provider ? ` via ${data.provider}` : ""}. Check that inbox.`,
                                });
                              } else {
                                toast({
                                  title: "Test failed",
                                  description:
                                    data.error || "Failed to send test email",
                                  variant: "destructive",
                                });
                              }
                            } catch {
                              toast({
                                title: "Error",
                                description: "Failed to send test email",
                                variant: "destructive",
                              });
                            } finally {
                              setEmailSettings((prev) => ({ ...prev, testing: false }));
                            }
                          }}
                          className='transition-all duration-200 hover:scale-105 active:scale-95'
                        >
                          {emailSettings.testing ? <Loader2 className='h-4 w-4 mr-2 animate-spin' /> : <Mail className='h-4 w-4 mr-2' />}
                          {emailSettings.testing ? "Sending test email…" : "Send Test Email"}
                        </Button>
                      </div>
                    </div>

                    {/* Save Button */}
                    <div className='flex justify-end'>
                      <Button
                        onClick={() => handleEmailSettingsUpdate(false)}
                        className='transition-all duration-200 hover:scale-105 active:scale-95'
                      >
                        <Save className='h-4 w-4 mr-2' />
                        Save Email Settings
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            )}
            </div>
          </Tabs>
        </div>
      )}
    </div>
  );
}
