"use client";

import type React from "react";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertTriangle,
  Check,
  ChevronsUpDown,
  Calculator,
  Edit2,
  Users,
  Package,
  PlusCircle,
  Loader2,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
// Supabase removed: now using server APIs (Prisma + NextAuth)
import { useNotification } from "@/contexts/notification-context";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import { classifyService } from "@/lib/service-pricing-types";

interface AddTelephoneLineModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  line?: any | null;
  startInEditMode?: boolean;
  onManageTeam?: (lineId: string) => void;
}

interface DPSuggestion {
  dp: string;
  count: number;
}

interface DrumOption {
  id: string;
  drum_number: string;
  current_quantity: number;
  item_name: string;
}

interface InventoryItemOption {
  id: string;
  name: string;
  unit: string;
}

export function AddTelephoneLineModal({
  open,
  onOpenChange,
  onSuccess,
  line = null,
  startInEditMode = false,
  onManageTeam,
}: AddTelephoneLineModalProps) {
  const [mobileStep, setMobileStep] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const formBodyRef = useRef<HTMLDivElement>(null);
  const lineSteps = ["Installation", "Cable & drum", "Materials"];
  const [loading, setLoading] = useState(false);
  const [lineDetailsLoading, setLineDetailsLoading] = useState(false);
  const [viewMode, setViewMode] = useState(Boolean(line && !startInEditMode));
  const [viewTab, setViewTab] = useState("overview");
  const [dpSuggestions, setDpSuggestions] = useState<DPSuggestion[]>([]);
  const [drumOptions, setDrumOptions] = useState<DrumOption[]>([]);
  const [dpOpen, setDpOpen] = useState(false);
  const [drumOpen, setDrumOpen] = useState(false);
  const [dpValidationError, setDpValidationError] = useState("");
  const [addDrumModalOpen, setAddDrumModalOpen] = useState(false);
  const [isCreatingDrum, setIsCreatingDrum] = useState(false);
  const [drumInvoiceNumber, setDrumInvoiceNumber] = useState("");
  const [drumInventoryItems, setDrumInventoryItems] = useState<
    InventoryItemOption[]
  >([]);
  const [drumForm, setDrumForm] = useState({
    item_id: "",
    drum_number: "",
    quantity: "2000",
    date: new Date().toISOString().split("T")[0],
    warehouse: "Main Warehouse",
    issued_by: "",
    drawn_by: "",
  });
  const [formData, setFormData] = useState<Record<string, any>>({
    // Basic Information
    date: new Date().toISOString().split("T")[0],
    phone_number: "",
    dp: "",
    power_dp: "",
    power_inbox: "",
    name: "",
    address: "",

    // Cable Measurements
    cable_start: "",
    cable_middle: "",
    cable_end: "",
    wastage_input: "",
    f1: "",
    g1: "",
    total_cable: "",

    // Drum Selection
    selected_drum_id: "",
    drum_number: "",

    // Inventory Fields (default values, but editable)
    retainers: "0",
    l_hook: "0",
    nut_bolt: "0",
    top_bolt: "0",
    c_hook: "1",
    fiber_rosette: "1",
    internal_wire: "",
    s_rosette: "0",
    fac: "2",
    casing: "",
    c_tie: "0",
    c_clip: "0",
    conduit: "",
    tag_tie: "1",
    ont_serial: "",
    voice_test_no: "",
    stb_serial: "",
    flexible: "2",
    rj45: "0",
    cat5: "",
    pole_67: "0",
    pole: "0",
    concrete_nail: "0",
    roll_plug: "0",
    screw_nail: "0",
    u_clip: "0",
    socket: "0",
    bend: "0",
    rj11: "0",
    rj12: "0",
  });

  const { addNotification } = useNotification();
  const { user, role } = useAuth();

  useEffect(() => {
    formBodyRef.current?.scrollTo({ top: 0 });
  }, [mobileStep]);

  // Auto-calculate F1, G1, and Total when cable values change
  useEffect(() => {
    const start = Number.parseFloat(formData.cable_start) || 0;
    const middle = Number.parseFloat(formData.cable_middle) || 0;
    const end = Number.parseFloat(formData.cable_end) || 0;
    const f1 = Math.abs(start - middle);
    const g1 = Math.abs(middle - end);
    const total_cable = f1 + g1;

    setFormData((prev) => ({
      ...prev,
      f1: f1.toFixed(2),
      g1: g1.toFixed(2),
      total_cable: total_cable.toFixed(2),
    }));
  }, [formData.cable_start, formData.cable_middle, formData.cable_end]);

  // Auto-calculate Nut & Bolt (½ of L-Hook)
  useEffect(() => {
    const lHook = Number(formData.l_hook) || 0;
    const nutBolt = Math.ceil(lHook / 2);
    setFormData((prev) => ({
      ...prev,
      nut_bolt: String(nutBolt),
    }));
  }, [formData.l_hook]);

  // Auto-sync Screw Nail with Roll Plug
  useEffect(() => {
    const rollPlug = Number(formData.roll_plug) || 0;
    setFormData((prev) => ({
      ...prev,
      screw_nail: String(rollPlug),
    }));
  }, [formData.roll_plug]);

  // Fetch available drums when modal opens
  useEffect(() => {
    let active = true;
    if (open) {
      setMobileStep(0);
      setViewMode(Boolean(line && !startInEditMode));
      setViewTab("overview");
      setDpValidationError("");
      fetchDrumOptions();
      if (line) {
        setLineDetailsLoading(true);
        const loadLine = async () => {
          try {
            const [lineResponse, usageResponse] = await Promise.all([
              fetch(`/api/lines/${line.id}`),
              fetch(`/api/lines/${line.id}/usage`),
            ]);
            const lineResult = await lineResponse.json();
            const usageResult = await usageResponse.json();
            if (!active) return;
            const saved = lineResult?.data ?? line;
            setFormData((current) => ({
              ...current,
              date: String(saved.date ?? line.date ?? current.date).slice(0, 10),
              phone_number: saved.telephone_no ?? saved.phone_number ?? line.telephone_no ?? "",
              dp: saved.dp ?? "",
              power_dp: String(saved.power_dp ?? ""),
              power_inbox: String(saved.power_inbox ?? ""),
              name: saved.name ?? "",
              address: saved.address ?? "",
              cable_start: String(saved.cable_start ?? 0),
              cable_middle: String(saved.cable_middle ?? 0),
              cable_end: String(saved.cable_end ?? 0),
              wastage_input: String(saved.wastage ?? 0),
              total_cable: String(saved.total_cable ?? 0),
              f1: String(saved.f1 ?? 0),
              g1: String(saved.g1 ?? 0),
              drum_number: saved.drum_number ?? "",
              selected_drum_id: usageResult?.data?.drum_id ?? "",
              ...Object.fromEntries([
                "retainers", "l_hook", "nut_bolt", "top_bolt", "c_hook", "fiber_rosette", "internal_wire", "s_rosette", "fac", "casing", "c_tie", "c_clip", "conduit", "tag_tie", "flexible", "rj45", "cat5", "pole_67", "pole", "concrete_nail", "roll_plug", "screw_nail", "u_clip", "socket", "bend", "rj11", "rj12", "ont_serial", "voice_test_no", "stb_serial",
              ].map((key) => [key, String(saved[key] ?? current[key] ?? "")]))
            }));
          } catch (error) {
            if (active) console.error("Failed to load line details for workspace", error);
          } finally {
            if (active) setLineDetailsLoading(false);
          }
        };
        void loadLine();
      } else {
        setLineDetailsLoading(false);
      }
    }
    return () => { active = false; };
  }, [open, line, startInEditMode]);

  // Fetch DP suggestions when DP input changes
  useEffect(() => {
    if (formData.dp.length >= 3) {
      fetchDPSuggestions();
    }
  }, [formData.dp]);

  useEffect(() => {
    if (!addDrumModalOpen) {
      setIsCreatingDrum(false);
      return;
    }

    const preparedDate = new Date().toISOString().split("T")[0];
    setDrumForm((prev) => ({
      ...prev,
      date: prev.date || preparedDate,
      warehouse: prev.warehouse || "Main Warehouse",
      issued_by:
        prev.issued_by ||
        (user as any)?.profile?.fullName ||
        (user as any)?.name ||
        "",
    }));

    void (async () => {
      await Promise.all([
        generateDrumInvoiceNumber(),
        fetchDrumInventoryItems(),
      ]);
    })();
  }, [addDrumModalOpen, user]);

  const fetchDrumOptions = async () => {
    try {
      const res = await fetch(`/api/drums?status=active&all=true`);
      if (!res.ok) throw new Error("Failed to fetch drums");
      const json = await res.json();
      const drums = (json.data || [])
        .filter((d: any) => (d.current_quantity || 0) > 10)
        .map((drum: any) => ({
          id: drum.id,
          drum_number: drum.drum_number,
          current_quantity: drum.current_quantity,
          item_name: drum.item_name || "Unknown",
        }));
      setDrumOptions(drums);
    } catch (error) {
      console.error("Error fetching drum options:", error);
    }
  };

  const generateDrumInvoiceNumber = async () => {
    try {
      const res = await fetch(`/api/inventory/invoices?generateNumber=true`);
      if (!res.ok) throw new Error("Failed to generate invoice number");
      const json = await res.json();
      setDrumInvoiceNumber(String(json.data));
    } catch (error) {
      console.error("Error generating invoice number:", error);
      const fallback = `INV-${new Date().getFullYear()}-${Date.now()
        .toString()
        .slice(-6)}`;
      setDrumInvoiceNumber(fallback);
    }
  };

  const fetchDrumInventoryItems = async () => {
    try {
      const res = await fetch(`/api/inventory?all=true`);
      if (!res.ok) throw new Error("Failed to load inventory items");
      const json = await res.json();
      const items: InventoryItemOption[] = (json.data || []).map(
        (item: any) => ({
          id: String(item.id),
          name: item.name ? String(item.name) : "Unnamed Item",
          unit: item.unit ? String(item.unit) : "",
        })
      );

      setDrumInventoryItems(items);

      if (items.length > 0) {
        setDrumForm((prev) => {
          if (prev.item_id) return prev;

          const defaultItem =
            items.find((item) =>
              item.name.toLowerCase().includes("drop wire")
            ) || items[0];

          return {
            ...prev,
            item_id: defaultItem.id,
          };
        });
      }
    } catch (error) {
      console.error("Error fetching inventory items for drum creation:", error);
      addNotification({
        title: "Error",
        message: "Failed to load inventory items for new drum",
        type: "error",
        category: "system",
      });
    }
  };

  const handleDrumFormChange = (field: string, value: string) => {
    setDrumForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const resetDrumFormState = (itemId?: string) => {
    setDrumForm({
      item_id: itemId ?? "",
      drum_number: "",
      quantity: "2000",
      date: new Date().toISOString().split("T")[0],
      warehouse: "Main Warehouse",
      issued_by: (user as any)?.profile?.fullName || (user as any)?.name || "",
      drawn_by: "",
    });
  };

  const handleAddDrumModalChange = (value: boolean) => {
    setAddDrumModalOpen(value);

    if (!value) {
      setIsCreatingDrum(false);
      setDrumInvoiceNumber("");
      resetDrumFormState();
    }
  };

  const handleCreateDrum = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCreatingDrum) return;

    const trimmedDrumNumber = drumForm.drum_number.trim();
    const quantityNumber = Number(drumForm.quantity);

    if (!trimmedDrumNumber) {
      addNotification({
        title: "Validation Error",
        message: "Please enter a drum number",
        type: "error",
        category: "system",
      });
      return;
    }

    if (!drumForm.item_id) {
      addNotification({
        title: "Validation Error",
        message: "Please select the inventory item",
        type: "error",
        category: "system",
      });
      return;
    }

    if (!Number.isFinite(quantityNumber) || quantityNumber <= 0) {
      addNotification({
        title: "Validation Error",
        message: "Quantity must be greater than zero",
        type: "error",
        category: "system",
      });
      return;
    }

    if (!drumForm.date) {
      addNotification({
        title: "Validation Error",
        message: "Please select the received date",
        type: "error",
        category: "system",
      });
      return;
    }

    setIsCreatingDrum(true);

    try {
      // Check duplication on server list
      const existingRes = await fetch(
        `/api/drums?all=true&search=${encodeURIComponent(trimmedDrumNumber)}`
      );
      if (!existingRes.ok) throw new Error("Failed to check existing drums");
      const existingJson = await existingRes.json();
      const existingDrums = (existingJson.data || []).filter(
        (d: any) =>
          (d.drum_number || "").toLowerCase() ===
          trimmedDrumNumber.toLowerCase()
      );

      if (existingDrums && existingDrums.length > 0) {
        addNotification({
          title: "Validation Error",
          message: `Drum #${trimmedDrumNumber} already exists`,
          type: "error",
          category: "system",
        });
        setIsCreatingDrum(false);
        return;
      }

      const invoiceNumber =
        drumInvoiceNumber ||
        `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;
      const selectedInventoryItem = drumInventoryItems.find(
        (item) => item.id === drumForm.item_id
      );

      const description = selectedInventoryItem?.name || "Inventory Item";
      const unit = selectedInventoryItem?.unit || "";
      // Use inventory invoice API to create invoice + item + drum tracking
      const resp = await fetch(`/api/inventory/invoices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_number: invoiceNumber,
          warehouse: drumForm.warehouse,
          date: drumForm.date,
          issued_by: drumForm.issued_by,
          drawn_by: drumForm.drawn_by,
          status: "completed",
          ocr_processed: false,
          ocr_image_url: null,
          items: [
            {
              item_id: drumForm.item_id,
              description,
              unit,
              quantity_requested: quantityNumber,
              quantity_issued: quantityNumber,
              drum_number: trimmedDrumNumber,
            },
          ],
        }),
      });
      if (!resp.ok) throw new Error("Failed to create inventory invoice");
      // Re-fetch drums list to get the new drum
      await fetchDrumOptions();

      addNotification({
        title: "Drum Added",
        message: `Drum #${trimmedDrumNumber} created with invoice ${invoiceNumber}`,
        type: "success",
        category: "system",
      });

      // Try to find newly created drum from refreshed list
      const newDrum = drumOptions.find(
        (d) => d.drum_number.toLowerCase() === trimmedDrumNumber.toLowerCase()
      );
      const newDrumId = newDrum?.id ? String(newDrum.id) : "";

      setFormData((prev) => ({
        ...prev,
        selected_drum_id: newDrumId || prev.selected_drum_id,
        drum_number: trimmedDrumNumber,
      }));

      setAddDrumModalOpen(false);
      setDrumOpen(false);
      setDrumInvoiceNumber("");
      resetDrumFormState(drumForm.item_id);
    } catch (error: any) {
      console.error("Error creating drum:", error);
      addNotification({
        title: "Error",
        message: error?.message || "Failed to create drum. Please try again.",
        type: "error",
        category: "system",
      });
    } finally {
      setIsCreatingDrum(false);
    }
  };

  const fetchDPSuggestions = async () => {
    try {
      const res = await fetch(
        `/api/lines/dp-suggestions?q=${encodeURIComponent(formData.dp)}`
      );
      if (!res.ok) throw new Error("Failed to fetch DP suggestions");
      const json = await res.json();
      setDpSuggestions(json.data || []);
    } catch (error) {
      console.error("Error fetching DP suggestions:", error);
    }
  };

  const validateDP = (dp: string): boolean => {
    if (classifyService(dp, "") === "PEO_TV") { setDpValidationError(""); return true; }
    const dpPattern = /^[A-Z]{1,4}-[A-Z]{1,4}-\d{4}-\d{3}-0[1-8]$/;

    if (!dpPattern.test(dp)) {
      setDpValidationError(
        "DP format should be: XX-XXXX-XXXX-XXX-0X (e.g., HR-PKJ-0536-021-05)"
      );
      return false;
    }

    setDpValidationError("");
    return true;
  };

  const checkDPUniqueness = async (dp: string): Promise<boolean> => {
    if (classifyService(dp, "") === "PEO_TV") return true;
    const parts = dp.split("-");
    if (parts.length !== 5) return false;

    const baseDP = parts.slice(0, 4).join("-");
    const lastValue = parts[4];

    try {
      const res = await fetch(
        `/api/lines/validate-dp?dp=${encodeURIComponent(
          `${baseDP}-${lastValue}`
        )}`
      );
      if (!res.ok) throw new Error("Failed to validate DP");
      const json = await res.json();
      if (json.exists) {
        setDpValidationError(
          `DP ${dp} already exists. Please use a different last value (01-08).`
        );
        return false;
      }

      return true;
    } catch (error) {
      console.error("Error checking DP uniqueness:", error);
      return false;
    }
  };

  const handleInputChange = (field: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    if (field === "dp" && typeof value === "string") {
      validateDP(value);
    }

    // Auto-fill drum number when drum is selected
    if (field === "selected_drum_id" && value) {
      const selectedDrum = drumOptions.find((drum) => drum.id === value);
      if (selectedDrum) {
        setFormData((prev) => ({
          ...prev,
          drum_number: selectedDrum.drum_number,
        }));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const requiredFields = Array.from(
      formRef.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        "[required]"
      ) ?? []
    );
    const firstInvalid = requiredFields.find((field) => !field.checkValidity());
    if (firstInvalid) {
      const step = Number(firstInvalid.closest<HTMLElement>("[data-line-step]")?.dataset.lineStep ?? 0);
      setMobileStep(step);
      requestAnimationFrame(() => firstInvalid.reportValidity());
      return;
    }

    setLoading(true);

    try {
      // Validate DP format
      if ((!line || formData.dp !== line.dp) && !validateDP(formData.dp)) {
        setLoading(false);
        return;
      }

      // A saved line may keep its current DP; uniqueness is checked only for
      // newly-created lines because the existing row owns its value already.
      if (!line || formData.dp !== line.dp) {
        const isUnique = await checkDPUniqueness(formData.dp);
        if (!isUnique) {
          setLoading(false);
          return;
        }
      }

      // Validate power values
      const powerDP = Number.parseFloat(formData.power_dp);
      const powerInbox = Number.parseFloat(formData.power_inbox);

      if (!line && (powerDP >= 30 || powerInbox >= 30)) {
        addNotification({
          title: "Validation Error",
          message: "Power values must be less than 30",
          type: "error",
          category: "system",
        });
        setLoading(false);
        return;
      }

      // Check if selected drum has enough cable
      const totalCableNeeded = Number.parseFloat(formData.total_cable);
      if (formData.selected_drum_id && totalCableNeeded > 0) {
        const selectedDrum = drumOptions.find(
          (drum) => drum.id === formData.selected_drum_id
        );
        if (selectedDrum && totalCableNeeded > selectedDrum.current_quantity) {
          addNotification({
            title: "Insufficient Cable",
            message: `Selected drum only has ${selectedDrum.current_quantity}m available, but ${totalCableNeeded}m is required`,
            type: "error",
            category: "system",
          });
          setLoading(false);
          return;
        }
      }

      // Prepare data for server API
      const insertData = {
        // Basic Information
        date: formData.date,
        telephone_no: formData.phone_number,
        dp: formData.dp,
        power_dp: powerDP,
        power_inbox: powerInbox,
        name: formData.name,
        address: formData.address,
        // Cable Measurements
        cable_start: Number.parseFloat(formData.cable_start),
        cable_middle: Number.parseFloat(formData.cable_middle),
        cable_end: Number.parseFloat(formData.cable_end),
        wastage_input: Number.parseFloat(formData.wastage_input) || 0,
        wastage: Number.parseFloat(formData.wastage_input) || 0,
        drum_number: formData.drum_number,

        // Inventory Fields
        retainers: Number(formData.retainers) || 0,
        l_hook: Number(formData.l_hook) || 0,
        nut_bolt: Number(formData.nut_bolt) || 0,
        top_bolt: Number(formData.top_bolt) || 0,
        c_hook: Number(formData.c_hook) || 1,
        fiber_rosette: Number(formData.fiber_rosette) || 1,
        internal_wire: Number(formData.internal_wire) || 0,
        s_rosette: Number(formData.s_rosette) || 0,
        fac: Number(formData.fac) || 2,
        casing: Number(formData.casing) || 0,
        c_tie: Number(formData.c_tie) || 0,
        c_clip: Number(formData.c_clip) || 0,
        conduit: Number(formData.conduit) || 0,
        tag_tie: Number(formData.tag_tie) || 1,
        ont_serial: formData.ont_serial || null,
        voice_test_no: formData.voice_test_no || null,
        stb_serial: formData.stb_serial || null,
        flexible: Number(formData.flexible) || 2,
        rj45: Number(formData.rj45) || 0,
        cat5: Number(formData.cat5) || 0,
        pole_67: Number(formData.pole_67) || 0,
        pole: Number(formData.pole) || 0,
        concrete_nail: Number(formData.concrete_nail) || 0,
        roll_plug: Number(formData.roll_plug) || 0,
        screw_nail: Number(formData.screw_nail) || 0,
        u_clip: Number(formData.u_clip) || 0,
        socket: Number(formData.socket) || 0,
        bend: Number(formData.bend) || 0,
        rj11: Number(formData.rj11) || 0,
        rj12: Number(formData.rj12) || 0,
      };

      // Call server API to create line and handle drum usage and inventory in a transaction
      const resp = await fetch(line ? `/api/lines/${line.id}` : `/api/lines/create-with-usage`, {
        method: line ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(line ? insertData : {
          ...insertData,
          selected_drum_id: formData.selected_drum_id,
          total_cable: Number.parseFloat(formData.total_cable) || 0,
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err?.error || "Failed to add telephone line details");
      }
      const result = await resp.json();
      const calculatedWastage = Number(result?.data?.wastage || 0);

      if (line && formData.selected_drum_id) {
        const usageResponse = await fetch(`/api/lines/${line.id}/update-with-usage`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            drum_id: formData.selected_drum_id,
            cable_used: Number.parseFloat(formData.total_cable) || 0,
          }),
        });
        if (!usageResponse.ok) {
          const usageError = await usageResponse.json().catch(() => ({}));
          throw new Error(usageError?.error || "Failed to update drum usage");
        }
      }

      addNotification({
        title: "Success",
        message: `${line ? "Telephone line details updated successfully." : "Telephone line details added successfully."} ${
          calculatedWastage > 0
            ? `Wastage: ${calculatedWastage.toFixed(2)}m`
            : ""
        }`,
        type: "success",
        category: "system",
      });

      onSuccess();
      onOpenChange(false);

      // Reset form to defaults
      setFormData({
        date: new Date().toISOString().split("T")[0],
        phone_number: "",
        dp: "",
        power_dp: "",
        power_inbox: "",
        name: "",
        address: "",
        cable_start: "",
        cable_middle: "",
        cable_end: "",
        wastage_input: "",
        f1: "",
        g1: "",
        total_cable: "",
        selected_drum_id: "",
        drum_number: "",
        retainers: "0",
        l_hook: "0",
        nut_bolt: "0",
        top_bolt: "0",
        c_hook: "1",
        fiber_rosette: "1",
        internal_wire: "",
        s_rosette: "0",
        fac: "2",
        casing: "",
        c_tie: "0",
        c_clip: "0",
        conduit: "",
        tag_tie: "1",
        ont_serial: "",
        voice_test_no: "",
        stb_serial: "",
        flexible: "2",
        rj45: "0",
        cat5: "",
        pole_67: "0",
        pole: "0",
        concrete_nail: "0",
        roll_plug: "0",
        screw_nail: "0",
        u_clip: "0",
        socket: "0",
        bend: "0",
        rj11: "0",
        rj12: "0",
      });
      setDpValidationError("");
    } catch (error: any) {
      addNotification({
        title: "Error",
        message: error.message,
        type: "error",
        category: "system",
      });
    } finally {
      setLoading(false);
    }
  };

  const isPowerInvalid = (value: string) => {
    const num = Number.parseFloat(value);
    return !isNaN(num) && num >= 30;
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className='add-line-dialog !overflow-hidden flex h-[min(94dvh,900px)] w-[min(96vw,1100px)] max-w-none flex-col gap-0 rounded-xl p-0 sm:h-[min(90vh,900px)]'>
          <DialogHeader className='shrink-0 border-b px-4 py-4 pr-14 sm:px-6 sm:py-5'>
            <DialogTitle className='text-lg sm:text-xl'>
              {line ? (viewMode ? `Line ${line.telephone_no ?? formData.phone_number}` : `Edit line ${line.telephone_no ?? formData.phone_number}`) : "Add telephone line"}
            </DialogTitle>
            <DialogDescription className='text-sm'>
              {line ? (viewMode ? "Installation, customer, cable, team, and material details." : "Update this line and its cable and material details.") : "Enter installation details, cable readings, and materials used."}
            </DialogDescription>
            {viewMode && role && ["admin", "moderator"].includes(role) && (
              <div className='absolute right-12 top-4 sm:right-14 sm:top-5'>
                <Button type='button' size='sm' onClick={() => setViewMode(false)}>
                  <Edit2 className='mr-1.5 h-4 w-4' /> Edit
                </Button>
              </div>
            )}
          </DialogHeader>

          {lineDetailsLoading && line ? (
            <div className='flex min-h-0 flex-1 items-center justify-center gap-2 text-sm text-muted-foreground'>
              <Loader2 className='h-4 w-4 animate-spin' /> Loading line details…
            </div>
          ) : viewMode && line ? (
            <div className='min-h-0 flex-1 overflow-y-auto p-4 sm:p-6'>
              <Tabs value={viewTab} onValueChange={setViewTab} className='space-y-4'>
                <TabsList className='grid h-9 w-full grid-cols-2 sm:w-[320px]'>
                  <TabsTrigger value='overview'>Line details</TabsTrigger>
                  <TabsTrigger value='materials'>Materials</TabsTrigger>
                </TabsList>
                <TabsContent value='overview' className='mt-0 space-y-4'>
                  <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
                    {[
                      ["Phone number", formData.phone_number], ["Installation date", formData.date], ["DP", formData.dp],
                      ["Customer", formData.name], ["Address", formData.address],
                      ["Power at DP", formData.power_dp || "—"],
                      ["Power at inbox", formData.power_inbox || "—"],
                      ["Cable start", `${formData.cable_start || "0"} m`], ["Cable middle", `${formData.cable_middle || "0"} m`],
                      ["Cable end", `${formData.cable_end || "0"} m`], ["F1 length", `${formData.f1 || "0"} m`],
                      ["G1 length", `${formData.g1 || "0"} m`], ["Total cable", `${formData.total_cable || "0"} m`], ["Wastage", `${formData.wastage_input || "0"} m`],
                      ["Drum", formData.drum_number || "—"], ["ONT serial", formData.ont_serial || "—"],
                      ["Voice test number", formData.voice_test_no || "—"], ["STB serial", formData.stb_serial || "—"],
                      ["Sheet sync", line.sheet_sync_status ? (line.sheet_sync_status === "review" ? "Needs review" : line.sheet_sync_status) : "Not linked"],
                    ].map(([label, value]) => (
                      <div key={label} className={cn("min-w-0 rounded-lg border bg-muted/20 px-3 py-2.5", label === "Address" && "sm:col-span-2 lg:col-span-3")}>
                        <div className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>{label}</div>
                        <div className='mt-0.5 break-words text-sm font-medium'>{value || "—"}</div>
                      </div>
                    ))}
                    <div className='rounded-lg border bg-muted/20 px-3 py-2.5'>
                      <div className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>Status</div>
                      <div className='mt-1 text-sm font-medium capitalize'>{String(line.status ?? "pending").replaceAll("_", " ")}</div>
                    </div>
                  </div>
                  <section className='rounded-lg border p-3 sm:p-4'>
                    <h3 className='mb-2 text-sm font-semibold'>Assigned team</h3>
                    <div className='flex flex-wrap items-center justify-between gap-3'>
                      {line.assignees?.length ? <div className='flex flex-wrap gap-2'>{line.assignees.map((person: any) => <span key={person.id} className='rounded-full bg-muted px-3 py-1 text-xs'>{person.full_name}</span>)}</div> : <p className='text-sm text-muted-foreground'>No team members assigned.</p>}
                      {onManageTeam && <Button type='button' size='sm' variant='outline' onClick={() => onManageTeam(line.id)}><Users className='mr-1.5 h-4 w-4' />Manage team</Button>}
                    </div>
                  </section>
                </TabsContent>
                <TabsContent value='materials' className='mt-0'>
                  <div className='grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5'>
                    {[
                      ["C Hook", "c_hook"], ["L Hook", "l_hook"], ["Retainers", "retainers"], ["Nut & Bolt", "nut_bolt"], ["Top Bolt", "top_bolt"],
                      ["U Clip", "u_clip"], ["Concrete Nail", "concrete_nail"], ["Roll Plug", "roll_plug"], ["Screw Nail", "screw_nail"], ["Socket", "socket"],
                      ["Bend", "bend"], ["RJ11", "rj11"], ["RJ12", "rj12"], ["RJ45", "rj45"], ["Fiber Rosette", "fiber_rosette"],
                      ["S Rosette", "s_rosette"], ["FAC", "fac"], ["Internal Wire", "internal_wire"], ["Casing", "casing"], ["Conduit", "conduit"],
                      ["C Tie", "c_tie"], ["C Clip", "c_clip"], ["Tag Tie", "tag_tie"], ["Flexible", "flexible"], ["Cat 5", "cat5"], ["5.6 m Pole", "pole"], ["6.7 m Pole", "pole_67"],
                    ].map(([label, key]) => <div key={key} className='flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm'><span className='text-muted-foreground'>{label}</span><strong className='tabular-nums'>{formData[key] || "0"}</strong></div>)}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          ) : (
          <>
          <div className='shrink-0 border-b bg-muted/20 px-4 py-3 md:hidden'>
            <div className='mb-2 flex items-center justify-between text-sm'>
              <span className='font-medium'>{lineSteps[mobileStep]}</span>
              <span className='text-muted-foreground'>Step {mobileStep + 1} of {lineSteps.length}</span>
            </div>
            <div className='flex gap-1.5' aria-label={`Step ${mobileStep + 1} of ${lineSteps.length}`}>
              {lineSteps.map((step, index) => (
                <div key={step} className={cn("h-1.5 flex-1 rounded-full", index <= mobileStep ? "bg-primary" : "bg-muted")} />
              ))}
            </div>
          </div>

          <form ref={formRef} noValidate onSubmit={handleSubmit} className='flex min-h-0 flex-1 flex-col overflow-hidden'>
            <div ref={formBodyRef} className='min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:space-y-5 sm:px-6 sm:py-5'>
            <div data-line-step='0' className={cn("grid grid-cols-1 gap-4 md:grid-cols-2", mobileStep === 0 ? "block md:grid" : "hidden md:grid")}>
            {/* Basic Information */}
            <div className='space-y-3 rounded-xl border bg-card p-4 sm:space-y-4 sm:p-5'>
              <h3 className='text-base font-semibold sm:text-lg'>
                Basic Information
              </h3>
              <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                <div>
                  <Label htmlFor='date'>Date</Label>
                  <Input
                    id='date'
                    type='date'
                    value={formData.date}
                    onChange={(e) => handleInputChange("date", e.target.value)}
                    required={!line}
                  />
                </div>
                <div>
                  <Label htmlFor='phone_number'>Phone Number</Label>
                  <Input
                    id='phone_number'
                    value={formData.phone_number}
                    onChange={(e) =>
                      handleInputChange("phone_number", e.target.value)
                    }
                    placeholder='e.g., 0342217442'
                    required
                  />
                </div>
              </div>
            </div>

            {/* DP Configuration */}
            <div className='space-y-3 rounded-xl border bg-card p-4 sm:space-y-4 sm:p-5'>
              <h3 className='text-base sm:text-lg font-medium'>
                DP Configuration
              </h3>
              <div>
                <Label htmlFor='dp'>DP</Label>
                <Input
                  id='dp'
                  value={formData.dp}
                  onChange={(e) => handleInputChange("dp", e.target.value)}
                  placeholder='e.g., HR-PKJ-0536-021-05'
                  required={!line}
                />
                {dpValidationError && (
                  <div className='flex items-center gap-2 mt-2 text-red-600 text-sm'>
                    <AlertTriangle className='h-4 w-4' />
                    {dpValidationError}
                  </div>
                )}
                <p className='text-xs text-muted-foreground mt-1'>
                  Format: XX-XXXX-XXXX-XXX-0X (2 uppercase strings, 2 numbers,
                  last value 01-08)
                </p>
              </div>
            </div>

            {/* Power Values */}
            <div className='space-y-3 rounded-xl border bg-card p-4 sm:space-y-4 sm:p-5'>
              <h3 className='text-base sm:text-lg font-medium'>
                Power Measurements
              </h3>
              <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                <div>
                  <Label htmlFor='power_dp'>Power (DP)</Label>
                  <Input
                    id='power_dp'
                    type='number'
                    step='0.01'
                    value={formData.power_dp}
                    onChange={(e) =>
                      handleInputChange("power_dp", e.target.value)
                    }
                    className={
                      isPowerInvalid(formData.power_dp)
                        ? "border-red-500 text-red-600"
                        : ""
                    }
                    required={!line}
                  />
                  {isPowerInvalid(formData.power_dp) && (
                    <p className='text-red-600 text-xs mt-1'>
                      ⚠️ Value must be less than 30
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor='power_inbox'>Power (Inbox)</Label>
                  <Input
                    id='power_inbox'
                    type='number'
                    step='0.01'
                    value={formData.power_inbox}
                    onChange={(e) =>
                      handleInputChange("power_inbox", e.target.value)
                    }
                    className={
                      isPowerInvalid(formData.power_inbox)
                        ? "border-red-500 text-red-600"
                        : ""
                    }
                    required={!line}
                  />
                  {isPowerInvalid(formData.power_inbox) && (
                    <p className='text-red-600 text-xs mt-1'>
                      ⚠️ Value must be less than 30
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Information */}
            <div className='space-y-3 rounded-xl border bg-card p-4 sm:space-y-4 sm:p-5 md:col-span-2'>
              <h3 className='text-base sm:text-lg font-medium'>
                Customer Information
              </h3>
              <div className='grid grid-cols-1 gap-4'>
                <div>
                  <Label htmlFor='name'>Name</Label>
                  <Input
                    id='name'
                    value={formData.name}
                    onChange={(e) => handleInputChange("name", e.target.value)}
                    required={!line}
                  />
                </div>
                <div>
                  <Label htmlFor='address'>Address</Label>
                  <Textarea
                    id='address'
                    value={formData.address}
                    onChange={(e) =>
                      handleInputChange("address", e.target.value)
                    }
                    required={!line}
                  />
                </div>
              </div>
            </div>
            </div>

            <div data-line-step='1' className={cn(mobileStep === 1 ? "block" : "hidden", "md:block")}>

            {/* Cable Measurements with Drum Selection */}
            <div className='space-y-4 rounded-xl border bg-card p-4 sm:space-y-5 sm:p-5'>
              <h3 className='text-lg font-medium flex items-center gap-2'>
                <Calculator className='h-5 w-5' />
                Cable Measurements & Drum Tracking
              </h3>

              {/* Drum Selection */}
              <div>
                <Label htmlFor='drum_selection'>Select Cable Drum</Label>
                <Popover open={drumOpen} onOpenChange={setDrumOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant='outline'
                      role='combobox'
                      aria-expanded={drumOpen}
                      className='w-full justify-between bg-transparent'
                    >
                      {formData.drum_number || "Select available drum"}
                      <ChevronsUpDown className='ml-2 h-4 w-4 shrink-0 opacity-50' />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className='w-full p-0'>
                    <Command>
                      <CommandInput placeholder='Search drums...' />
                      <CommandList>
                        <CommandEmpty>No available drums found.</CommandEmpty>
                        <CommandGroup>
                          {drumOptions.map((drum) => (
                            <CommandItem
                              key={drum.id}
                              value={drum.id}
                              onSelect={(currentValue) => {
                                handleInputChange(
                                  "selected_drum_id",
                                  currentValue
                                );
                                setDrumOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  formData.selected_drum_id === drum.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              <div className='flex flex-col'>
                                <span>{drum.drum_number}</span>
                                <span className='text-xs text-muted-foreground'>
                                  {drum.item_name} - {drum.current_quantity}m
                                  available
                                </span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <div className='mt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2'>
                  <p className='text-xs text-muted-foreground'>
                    Select a drum to track cable usage. Only drums with more
                    than 10m are shown.
                  </p>
                  <Button
                    type='button'
                    variant='secondary'
                    size='sm'
                    className='w-full sm:w-auto gap-2'
                    onClick={() => handleAddDrumModalChange(true)}
                  >
                    <PlusCircle className='h-4 w-4' />
                    Add new drum
                  </Button>
                </div>
                <p className='text-xs text-muted-foreground'>
                  New drums automatically create an inventory invoice and update
                  available stock.
                </p>
              </div>

              <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
                <div>
                  <Label htmlFor='cable_start'>Cable Start (m)</Label>
                  <Input
                    id='cable_start'
                    type='number'
                    step='0.01'
                    value={formData.cable_start}
                    onChange={(e) =>
                      handleInputChange("cable_start", e.target.value)
                    }
                    placeholder='e.g., 1500'
                    required={!line}
                  />
                </div>
                <div>
                  <Label htmlFor='cable_middle'>Cable Middle (m)</Label>
                  <Input
                    id='cable_middle'
                    type='number'
                    step='0.01'
                    value={formData.cable_middle}
                    onChange={(e) =>
                      handleInputChange("cable_middle", e.target.value)
                    }
                    placeholder='e.g., 1450'
                    required={!line}
                  />
                </div>
                <div>
                  <Label htmlFor='cable_end'>Cable End (m)</Label>
                  <Input
                    id='cable_end'
                    type='number'
                    step='0.01'
                    value={formData.cable_end}
                    onChange={(e) =>
                      handleInputChange("cable_end", e.target.value)
                    }
                    placeholder='e.g., 1400'
                    required={!line}
                  />
                </div>
              </div>

              {/* Auto-calculated values */}
              <div className='grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-lg'>
                <div>
                  <Label className='text-sm font-medium'>
                    F1 (|Start - Middle|)
                  </Label>
                  <div className='text-lg font-bold text-blue-600'>
                    {formData.f1}m
                  </div>
                </div>
                <div>
                  <Label className='text-sm font-medium'>
                    G1 (|Middle - End|)
                  </Label>
                  <div className='text-lg font-bold text-blue-600'>
                    {formData.g1}m
                  </div>
                </div>
                <div>
                  <Label className='text-sm font-medium'>
                    Total Cable Used (F1 + G1)
                  </Label>
                  <div className='text-lg font-bold text-green-600'>
                    {formData.total_cable}m
                  </div>
                </div>
                <div>
                  <Label htmlFor='wastage_input'>Manual Wastage</Label>
                  <Input
                    id='wastage_input'
                    type='number'
                    step='0.01'
                    value={formData.wastage_input}
                    onChange={(e) =>
                      handleInputChange("wastage_input", e.target.value)
                    }
                    placeholder='0.00'
                  />
                </div>
              </div>

              {/* Drum availability check */}
              {formData.selected_drum_id &&
                Number.parseFloat(formData.total_cable || "0") > 0 && (
                  <div className='p-3 bg-blue-50 dark:bg-blue-950 rounded-lg'>
                    <div className='flex items-center gap-2'>
                      <Package className='h-4 w-4 text-blue-600' />
                      <span className='text-sm font-medium'>
                        Drum Usage Check
                      </span>
                    </div>
                    <p className='text-sm text-muted-foreground mt-1'>
                      Required: {formData.total_cable}m | Available:{" "}
                      {drumOptions
                        .find((d) => d.id === formData.selected_drum_id)
                        ?.current_quantity.toFixed(2)}
                      m
                    </p>
                    {Number.parseFloat(formData.total_cable) >
                      (drumOptions.find(
                        (d) => d.id === formData.selected_drum_id
                      )?.current_quantity || 0) && (
                      <p className='text-sm text-red-600 mt-1'>
                        ⚠️ Insufficient cable in selected drum
                      </p>
                    )}
                  </div>
                )}
            </div>

            </div>

            <Separator className='hidden md:block' />

            {/* Inventory Section - keeping the existing comprehensive inventory fields */}
            <div data-line-step='2' className={cn(mobileStep === 2 ? "block" : "hidden", "md:block")}>
            <div className='space-y-4 rounded-xl border bg-card p-3 sm:space-y-5 sm:p-4 [&_input]:h-9 [&_input]:text-sm [&_label]:text-xs [&_label]:leading-4'>
              <h3 className='text-lg font-medium flex items-center gap-2'>
                <Package className='h-5 w-5' />
                Inventory & Materials Used
              </h3>

              {/* Hardware Components */}
              <div className='space-y-2'>
                <h4 className='text-md font-medium text-muted-foreground'>
                  Hardware Components
                </h4>
                <div className='grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6'>
                  <div>
                    <Label htmlFor='retainers'>Retainers</Label>
                    <Input
                      id='retainers'
                      type='number'
                      min='0'
                      value={formData.retainers}
                      onChange={(e) =>
                        handleInputChange("retainers", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='l_hook'>L-Hook</Label>
                    <Input
                      id='l_hook'
                      type='number'
                      min='0'
                      value={formData.l_hook}
                      onChange={(e) =>
                        handleInputChange("l_hook", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label
                      htmlFor='nut_bolt'
                      className='flex items-center gap-1'
                    >
                      Nut & Bolt
                      <span title='Auto-calculated: ½ of L-Hook'>
                        <Calculator className='h-3 w-3 text-blue-500' />
                      </span>
                    </Label>
                    <Input
                      id='nut_bolt'
                      type='number'
                      min='0'
                      value={formData.nut_bolt}
                      onChange={(e) =>
                        handleInputChange("nut_bolt", e.target.value)
                      }
                      className='bg-blue-50 dark:bg-blue-950'
                    />
                    <p className='text-xs text-blue-600 mt-1'>
                      Auto: ½ of L-Hook (
                      {Math.ceil(
                        (Number.parseInt(formData.l_hook.toString()) || 0) / 2
                      )}
                      )
                    </p>
                  </div>
                  <div>
                    <Label htmlFor='top_bolt'>Top-Bolt</Label>
                    <Input
                      id='top_bolt'
                      type='number'
                      min='0'
                      value={formData.top_bolt}
                      onChange={(e) =>
                        handleInputChange("top_bolt", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='c_hook'>C-Hook (Default: 1)</Label>
                    <Input
                      id='c_hook'
                      type='number'
                      min='0'
                      value={formData.c_hook}
                      onChange={(e) =>
                        handleInputChange("c_hook", e.target.value)
                      }
                      className='bg-green-50 dark:bg-green-950'
                    />
                  </div>
                  <div>
                    <Label htmlFor='u_clip'>U-clip</Label>
                    <Input
                      id='u_clip'
                      type='number'
                      min='0'
                      value={formData.u_clip}
                      onChange={(e) =>
                        handleInputChange("u_clip", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='concrete_nail'>Concrete Nail</Label>
                    <Input
                      id='concrete_nail'
                      type='number'
                      min='0'
                      value={formData.concrete_nail}
                      onChange={(e) =>
                        handleInputChange("concrete_nail", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='roll_plug'>Roll Plug</Label>
                    <Input
                      id='roll_plug'
                      type='number'
                      min='0'
                      value={formData.roll_plug}
                      onChange={(e) =>
                        handleInputChange("roll_plug", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label
                      htmlFor='screw_nail'
                      className='flex items-center gap-1'
                    >
                      Screw Nail
                      <span title='Auto-synced with Roll Plug'>
                        <Calculator className='h-3 w-3 text-blue-500' />
                      </span>
                    </Label>
                    <Input
                      id='screw_nail'
                      type='number'
                      min='0'
                      value={formData.screw_nail}
                      onChange={(e) =>
                        handleInputChange("screw_nail", e.target.value)
                      }
                      className='bg-blue-50 dark:bg-blue-950'
                    />
                    <p className='text-xs text-blue-600 mt-1'>
                      Auto: Same as Roll Plug ({formData.roll_plug})
                    </p>
                  </div>
                </div>
              </div>

              {/* Fiber & Network Components */}
              <div className='space-y-2'>
                <h4 className='text-md font-medium text-muted-foreground'>
                  Fiber & Network Components
                </h4>
                <div className='grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6'>
                  <div>
                    <Label htmlFor='fiber_rosette'>
                      Fiber-Rosette (Default: 1)
                    </Label>
                    <Input
                      id='fiber_rosette'
                      type='number'
                      min='0'
                      value={formData.fiber_rosette}
                      onChange={(e) =>
                        handleInputChange("fiber_rosette", e.target.value)
                      }
                      className='bg-green-50 dark:bg-green-950'
                    />
                  </div>
                  <div>
                    <Label htmlFor='s_rosette'>S-Rosette</Label>
                    <Input
                      id='s_rosette'
                      type='number'
                      min='0'
                      value={formData.s_rosette}
                      onChange={(e) =>
                        handleInputChange("s_rosette", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='fac'>FAC (Default: 2)</Label>
                    <Input
                      id='fac'
                      type='number'
                      min='0'
                      value={formData.fac}
                      onChange={(e) => handleInputChange("fac", e.target.value)}
                      className='bg-green-50 dark:bg-green-950'
                    />
                  </div>
                  <div>
                    <Label htmlFor='rj45'>RJ45</Label>
                    <Input
                      id='rj45'
                      type='number'
                      min='0'
                      value={formData.rj45}
                      onChange={(e) =>
                        handleInputChange("rj45", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='rj11'>RJ11</Label>
                    <Input
                      id='rj11'
                      type='number'
                      min='0'
                      value={formData.rj11}
                      onChange={(e) =>
                        handleInputChange("rj11", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='rj12'>RJ12</Label>
                    <Input
                      id='rj12'
                      type='number'
                      min='0'
                      value={formData.rj12}
                      onChange={(e) =>
                        handleInputChange("rj12", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='socket'>Socket</Label>
                    <Input
                      id='socket'
                      type='number'
                      min='0'
                      value={formData.socket}
                      onChange={(e) =>
                        handleInputChange("socket", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='bend'>Bend</Label>
                    <Input
                      id='bend'
                      type='number'
                      min='0'
                      value={formData.bend}
                      onChange={(e) =>
                        handleInputChange("bend", e.target.value)
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Cables & Wiring */}
              <div className='space-y-2'>
                <h4 className='text-md font-medium text-muted-foreground'>
                  Cables & Wiring (meters)
                </h4>
                <div className='grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6'>
                  <div>
                    <Label htmlFor='internal_wire'>Internal Wire</Label>
                    <Input
                      id='internal_wire'
                      type='number'
                      step='0.01'
                      min='0'
                      value={formData.internal_wire}
                      onChange={(e) =>
                        handleInputChange("internal_wire", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='cat5'>Cat 5</Label>
                    <Input
                      id='cat5'
                      type='number'
                      step='0.01'
                      min='0'
                      value={formData.cat5}
                      onChange={(e) =>
                        handleInputChange("cat5", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='casing'>Casing</Label>
                    <Input
                      id='casing'
                      type='number'
                      step='0.01'
                      min='0'
                      value={formData.casing}
                      onChange={(e) =>
                        handleInputChange("casing", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='conduit'>Conduit</Label>
                    <Input
                      id='conduit'
                      type='number'
                      step='0.01'
                      min='0'
                      value={formData.conduit}
                      onChange={(e) =>
                        handleInputChange("conduit", e.target.value)
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Accessories & Ties */}
              <div className='space-y-2'>
                <h4 className='text-md font-medium text-muted-foreground'>
                  Accessories & Ties
                </h4>
                <div className='grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6'>
                  <div>
                    <Label htmlFor='c_tie'>C-tie</Label>
                    <Input
                      id='c_tie'
                      type='number'
                      min='0'
                      value={formData.c_tie}
                      onChange={(e) =>
                        handleInputChange("c_tie", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='c_clip'>C-clip</Label>
                    <Input
                      id='c_clip'
                      type='number'
                      min='0'
                      value={formData.c_clip}
                      onChange={(e) =>
                        handleInputChange("c_clip", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='tag_tie'>Tag tie (Default: 1)</Label>
                    <Input
                      id='tag_tie'
                      type='number'
                      min='0'
                      value={formData.tag_tie}
                      onChange={(e) =>
                        handleInputChange("tag_tie", e.target.value)
                      }
                      className='bg-green-50 dark:bg-green-950'
                    />
                  </div>
                  <div>
                    <Label htmlFor='flexible'>Flexible (Default: 2)</Label>
                    <Input
                      id='flexible'
                      type='number'
                      min='0'
                      value={formData.flexible}
                      onChange={(e) =>
                        handleInputChange("flexible", e.target.value)
                      }
                      className='bg-green-50 dark:bg-green-950'
                    />
                  </div>
                </div>
              </div>

              {/* Infrastructure */}
              <div className='space-y-2'>
                <h4 className='text-md font-medium text-muted-foreground'>
                  Infrastructure
                </h4>
                <div className='grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6'>
                  <div>
                    <Label htmlFor='pole_67'>Pole 6.7</Label>
                    <Input
                      id='pole_67'
                      type='number'
                      min='0'
                      value={formData.pole_67}
                      onChange={(e) =>
                        handleInputChange("pole_67", e.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor='pole'>Pole 5.6</Label>
                    <Input
                      id='pole'
                      type='number'
                      min='0'
                      value={formData.pole}
                      onChange={(e) =>
                        handleInputChange("pole", e.target.value)
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Device Serials */}
              <div className='space-y-3 sm:space-y-4'>
                <h4 className='text-md font-medium text-muted-foreground'>
                  Device Information
                </h4>
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3'>
                  <div>
                    <Label htmlFor='ont_serial'>ONT (Hexadecimal Serial)</Label>
                    <Input
                      id='ont_serial'
                      value={formData.ont_serial}
                      onChange={(e) =>
                        handleInputChange(
                          "ont_serial",
                          e.target.value.toUpperCase()
                        )
                      }
                      placeholder='e.g., 48575443A1B2C3D4'
                      className='font-mono'
                    />
                  </div>
                  <div>
                    <Label htmlFor='voice_test_no'>Voice Test No</Label>
                    <Input
                      id='voice_test_no'
                      value={formData.voice_test_no}
                      onChange={(e) =>
                        handleInputChange("voice_test_no", e.target.value)
                      }
                      placeholder='Voice test number'
                    />
                  </div>
                  <div>
                    <Label htmlFor='stb_serial'>STB (Hexadecimal Serial)</Label>
                    <Input
                      id='stb_serial'
                      value={formData.stb_serial}
                      onChange={(e) =>
                        handleInputChange(
                          "stb_serial",
                          e.target.value.toUpperCase()
                        )
                      }
                      placeholder='e.g., 12345ABCDEF67890'
                      className='font-mono'
                    />
                  </div>
                </div>
              </div>
            </div>
            </div>
            </div>

            <DialogFooter className='sticky bottom-0 z-10 shrink-0 border-t bg-background/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:flex-row sm:gap-2 sm:px-6'>
              <Button
                type='button'
                variant='outline'
                onClick={() => line ? setViewMode(true) : onOpenChange(false)}
                className='w-full sm:w-auto'
              >
                {line ? "Back to details" : "Cancel"}
              </Button>
              {mobileStep > 0 && (
                <Button type='button' variant='outline' onClick={() => setMobileStep((step) => Math.max(0, step - 1))} className='w-full md:hidden'>
                  Back
                </Button>
              )}
              {mobileStep < lineSteps.length - 1 && (
                <Button type='button' onClick={() => {
                  const section = formRef.current?.querySelector<HTMLElement>(`[data-line-step="${mobileStep}"]`);
                  const invalid = Array.from(section?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("[required]") ?? []).find((field) => !field.checkValidity());
                  if (invalid) { invalid.reportValidity(); return; }
                  if (
                    mobileStep === 0 &&
                    (dpValidationError || (!line && (isPowerInvalid(formData.power_dp) || isPowerInvalid(formData.power_inbox))))
                  ) return;
                  setMobileStep((step) => Math.min(lineSteps.length - 1, step + 1));
                }} className='w-full md:hidden'>
                  Continue
                </Button>
              )}
              <Button
                type='submit'
                disabled={loading || lineDetailsLoading || !!dpValidationError}
                className={cn("w-full sm:w-auto", mobileStep < lineSteps.length - 1 && "hidden md:inline-flex")}
              >
                {loading ? (line ? "Saving..." : "Adding...") : (line ? "Save changes" : "Add telephone line")}
              </Button>
            </DialogFooter>
          </form>
          </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={addDrumModalOpen} onOpenChange={handleAddDrumModalChange}>
        <DialogContent className='max-w-2xl p-4 sm:p-6'>
          <DialogHeader>
            <DialogTitle className='text-lg sm:text-xl'>
              Add new cable drum
            </DialogTitle>
            <DialogDescription className='text-sm'>
              Creating a drum automatically records an inventory invoice and
              updates stock levels.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateDrum} className='space-y-6'>
            <div className='space-y-4'>
              <div className='space-y-2'>
                <Label htmlFor='drum_item'>Inventory item</Label>
                <Select
                  value={drumForm.item_id}
                  onValueChange={(value) =>
                    handleDrumFormChange("item_id", value)
                  }
                  disabled={isCreatingDrum || drumInventoryItems.length === 0}
                >
                  <SelectTrigger id='drum_item'>
                    <SelectValue placeholder='Select inventory item' />
                  </SelectTrigger>
                  <SelectContent>
                    {drumInventoryItems.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        <div className='flex flex-col text-left'>
                          <span>{item.name}</span>
                          {item.unit && (
                            <span className='text-xs text-muted-foreground'>
                              Unit: {item.unit}
                            </span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {drumInventoryItems.length === 0 && (
                  <p className='text-xs text-muted-foreground'>
                    No inventory items found. Add a cable item in inventory
                    first.
                  </p>
                )}
              </div>

              <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                <div className='space-y-2'>
                  <Label htmlFor='drum_number'>Drum number</Label>
                  <Input
                    id='drum_number'
                    value={drumForm.drum_number}
                    onChange={(event) =>
                      handleDrumFormChange("drum_number", event.target.value)
                    }
                    placeholder='e.g., DW-2401'
                    required
                    disabled={isCreatingDrum}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='drum_quantity'>Quantity (m)</Label>
                  <Input
                    id='drum_quantity'
                    type='number'
                    min='1'
                    step='1'
                    value={drumForm.quantity}
                    onChange={(event) =>
                      handleDrumFormChange("quantity", event.target.value)
                    }
                    required
                    disabled={isCreatingDrum}
                  />
                </div>
              </div>

              <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                <div className='space-y-2'>
                  <Label htmlFor='drum_date'>Received date</Label>
                  <Input
                    id='drum_date'
                    type='date'
                    value={drumForm.date}
                    onChange={(event) =>
                      handleDrumFormChange("date", event.target.value)
                    }
                    required
                    disabled={isCreatingDrum}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='drum_warehouse'>Warehouse / location</Label>
                  <Input
                    id='drum_warehouse'
                    value={drumForm.warehouse}
                    onChange={(event) =>
                      handleDrumFormChange("warehouse", event.target.value)
                    }
                    placeholder='Main Warehouse'
                    required
                    disabled={isCreatingDrum}
                  />
                </div>
              </div>

              <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                <div className='space-y-2'>
                  <Label htmlFor='drum_issued_by'>Issued by</Label>
                  <Input
                    id='drum_issued_by'
                    value={drumForm.issued_by}
                    onChange={(event) =>
                      handleDrumFormChange("issued_by", event.target.value)
                    }
                    placeholder='Inventory manager'
                    disabled={isCreatingDrum}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='drum_drawn_by'>Drawn by</Label>
                  <Input
                    id='drum_drawn_by'
                    value={drumForm.drawn_by}
                    onChange={(event) =>
                      handleDrumFormChange("drawn_by", event.target.value)
                    }
                    placeholder='Field crew or contractor'
                    disabled={isCreatingDrum}
                  />
                </div>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='drum_invoice_number'>Invoice number</Label>
                <div className='flex flex-col sm:flex-row sm:items-center gap-2'>
                  <Input
                    id='drum_invoice_number'
                    value={drumInvoiceNumber}
                    placeholder='Generating invoice number...'
                    readOnly
                    disabled
                  />
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() => void generateDrumInvoiceNumber()}
                    disabled={isCreatingDrum}
                    className='sm:w-auto'
                  >
                    Refresh
                  </Button>
                </div>
                <p className='text-xs text-muted-foreground'>
                  This invoice will be saved with the drum entry for stock
                  tracking.
                </p>
              </div>
            </div>

            <DialogFooter className='flex-col sm:flex-row gap-2 sm:gap-0'>
              <Button
                type='button'
                variant='outline'
                onClick={() => handleAddDrumModalChange(false)}
                className='w-full sm:w-auto'
                disabled={isCreatingDrum}
              >
                Cancel
              </Button>
              <Button
                type='submit'
                className='w-full sm:w-auto'
                disabled={isCreatingDrum || drumInventoryItems.length === 0}
              >
                {isCreatingDrum ? (
                  <span className='flex items-center gap-2'>
                    <Loader2 className='h-4 w-4 animate-spin' />
                    Creating drum...
                  </span>
                ) : (
                  "Save drum"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
