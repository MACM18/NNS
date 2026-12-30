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
import { LineWorkspaceFields } from "@/components/lines/line-workspace-fields";
import {
  Check,
  ChevronsUpDown,
  Cable,
  Save,
  Edit2,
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
  const savedFormRef = useRef<Record<string, any> | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [lineDetailsLoading, setLineDetailsLoading] = useState(false);
  const [viewMode, setViewMode] = useState(Boolean(line && !startInEditMode));
  const [dpSuggestions, setDpSuggestions] = useState<DPSuggestion[]>([]);
  const [drumOptions, setDrumOptions] = useState<DrumOption[]>([]);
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
      setLoadError("");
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
            if (!lineResponse.ok || !usageResponse.ok) throw new Error("Could not load the complete line record. Close this window and try again.");
            const lineResult = await lineResponse.json();
            const usageResult = await usageResponse.json();
            if (!active) return;
            const saved = lineResult?.data ?? line;
            setFormData((current) => {
              const savedValues = {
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
              };
              savedFormRef.current = savedValues;
              return savedValues;
            });
          } catch (error) {
            if (active) setLoadError(error instanceof Error ? error.message : "Could not load line details.");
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
    if (viewMode || loading || lineDetailsLoading || loadError) return;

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
        c_hook: Number(formData.c_hook) || 0,
        fiber_rosette: Number(formData.fiber_rosette) || 0,
        internal_wire: Number(formData.internal_wire) || 0,
        s_rosette: Number(formData.s_rosette) || 0,
        fac: Number(formData.fac) || 0,
        casing: Number(formData.casing) || 0,
        c_tie: Number(formData.c_tie) || 0,
        c_clip: Number(formData.c_clip) || 0,
        conduit: Number(formData.conduit) || 0,
        tag_tie: Number(formData.tag_tie) || 0,
        ont_serial: formData.ont_serial || null,
        voice_test_no: formData.voice_test_no || null,
        stb_serial: formData.stb_serial || null,
        flexible: Number(formData.flexible) || 0,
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

  const canEdit = Boolean(role && ["admin", "moderator"].includes(role));
  const cancelEditing = () => {
    if (savedFormRef.current) setFormData({ ...savedFormRef.current });
    setDpValidationError("");
    setViewMode(true);
  };

  const drumControl = <div className='space-y-2'>
    <Label>Cable drum</Label>
    <Popover open={drumOpen && !viewMode} onOpenChange={setDrumOpen}>
      <PopoverTrigger asChild>
        <Button type='button' variant='outline' role='combobox' aria-label='Cable drum' aria-expanded={drumOpen && !viewMode} disabled={viewMode} className='w-full justify-between gap-2'>
          <span className='min-w-0 truncate'>{formData.drum_number || "Select available drum"}</span>
          <ChevronsUpDown className='h-4 w-4 shrink-0 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0'>
        <Command>
          <CommandInput placeholder='Search drums...' />
          <CommandList><CommandEmpty>No available drums found.</CommandEmpty><CommandGroup>
            {drumOptions.map((drum) => <CommandItem key={drum.id} value={drum.drum_number} onSelect={() => { handleInputChange("selected_drum_id", drum.id); setDrumOpen(false); }}>
              <Check className={cn("mr-2 h-4 w-4 shrink-0", formData.selected_drum_id === drum.id ? "opacity-100" : "opacity-0")} />
              <div className='min-w-0'><p className='break-words'>{drum.drum_number}</p><p className='text-xs text-muted-foreground'>{drum.item_name} · {drum.current_quantity} m available</p></div>
            </CommandItem>)}
          </CommandGroup></CommandList>
        </Command>
      </PopoverContent>
    </Popover>
    <div className='flex items-center justify-between gap-3'>
      <p className='text-xs text-muted-foreground'>Drums with more than 10 m available.</p>
      <Button type='button' variant='outline' size='sm' disabled={viewMode} onClick={() => handleAddDrumModalChange(true)}><PlusCircle className='mr-1 h-3.5 w-3.5' />Add drum</Button>
    </div>
    {!viewMode && <p className='text-[11px] text-muted-foreground'>Adding a drum creates an inventory receipt and updates stock.</p>}
    {formData.selected_drum_id && <div className='rounded-md bg-primary/5 p-2 text-xs'>Cable used: <strong>{formData.total_cable || "0"} m</strong>{drumOptions.find((drum) => drum.id === formData.selected_drum_id) && <> · Available: <strong>{drumOptions.find((drum) => drum.id === formData.selected_drum_id)?.current_quantity} m</strong></>}</div>}
  </div>;

  return (
    <>
      <Dialog open={open} onOpenChange={(nextOpen) => { if (!loading) onOpenChange(nextOpen); }}>
        <DialogContent data-line-workspace data-mode={viewMode ? "view" : "edit"} className='add-line-dialog !overflow-hidden flex h-[min(94dvh,900px)] w-[min(96vw,1100px)] max-w-none flex-col gap-0 rounded-xl p-0 sm:h-[min(90vh,900px)]'>
          <DialogHeader className='shrink-0 border-b bg-primary/[0.04] px-4 py-4 pr-14 sm:px-5 sm:pr-14'>
            <div className='flex min-w-0 items-center gap-3'>
              <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-primary/10 text-primary'><Cable className='h-5 w-5' /></span>
              <div className='min-w-0'>
                <DialogTitle className='break-words text-lg'> {line ? `Line ${line.telephone_no ?? formData.phone_number}` : "New telephone line"}</DialogTitle>
                <DialogDescription className='text-xs'>{line ? "Installation record" : "Customer, cable and material details"}</DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className='flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 sm:px-5'>
            <div className='flex flex-wrap items-center gap-2 text-xs'>
              <span className='rounded-md bg-primary/10 px-2 py-1 font-medium text-primary'>{line ? (viewMode ? "View only" : "Editing") : "New entry"}</span>
              {line && <span className='capitalize text-muted-foreground'>{String(line.status || "pending").replaceAll("_", " ")}</span>}
              {line?.sheet_sync_status && <span className='border-l pl-2 text-muted-foreground'>Sheet: {line.sheet_sync_status === "review" ? "Needs review" : line.sheet_sync_status}</span>}
            </div>
            {line && canEdit && <Button type='button' size='sm' variant='outline' disabled={!viewMode || lineDetailsLoading || Boolean(loadError)} onClick={() => setViewMode(false)}><Edit2 className='mr-1 h-3.5 w-3.5' />Edit</Button>}
          </div>
          {lineDetailsLoading ? <div className='flex min-h-0 flex-1 items-center justify-center gap-2 text-sm text-muted-foreground'><Loader2 className='h-4 w-4 animate-spin' />Loading line details…</div> : loadError ? <div role='alert' className='p-5 text-sm text-destructive'>{loadError}</div> :
            <form ref={formRef} noValidate onSubmit={handleSubmit} className='flex min-h-0 flex-1 flex-col overflow-hidden'>
              <div ref={formBodyRef} className='min-h-0 flex-1 overflow-y-auto overscroll-contain bg-muted/20 p-3 sm:p-4'>
                <LineWorkspaceFields values={formData} readOnly={viewMode || loading} creating={!line} section={mobileStep} onSectionChange={setMobileStep} onChange={handleInputChange} dpError={dpValidationError} drumControl={drumControl} workers={line?.assignees} onManageTeam={line && onManageTeam && canEdit ? () => onManageTeam(line.id) : undefined} />
              </div>
              <DialogFooter className='shrink-0 border-t bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:justify-between'>
                <p className='mr-auto hidden text-xs text-muted-foreground sm:block'>{viewMode ? "Choose Edit to update this record." : "Changes are saved when you submit."}</p>
                <Button type='button' variant='outline' disabled={loading} onClick={() => line && !viewMode ? cancelEditing() : onOpenChange(false)}>{viewMode ? "Close" : line ? "Cancel edits" : "Cancel"}</Button>
                {!viewMode && <Button type='submit' disabled={loading || lineDetailsLoading || !!dpValidationError}><Save className='mr-1.5 h-4 w-4' />{loading ? "Saving…" : line ? "Save changes" : "Create line"}</Button>}
              </DialogFooter>
            </form>
          }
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
