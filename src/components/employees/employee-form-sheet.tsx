"use client";

import * as React from "react";
import { UserCheck } from "lucide-react";
import { formatAED } from "@/lib/utils";
import {
  OTHER_NATIONALITIES,
  TOP_NATIONALITIES,
} from "@/lib/nationalities";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { ErrorMessage } from "@/components/crm/form-field";

interface EmployeeFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  initialEmployee?: {
    id: string;
    fullName: string;
    passportNumber: string;
    nationality: string;
    dateOfBirth: string | null;
    mobileNumber: string;
    emergencyContact: string | null;
    joiningDate: string;
    jobDesignation: string;
    department: string;
    employmentStatus: string;
    basicSalary: number;
    allowances: number;
    previousSalaryBalance?: number;
    bankName?: string | null;
    iban?: string | null;
  };
}

export function EmployeeFormSheet({
  open,
  onOpenChange,
  onSuccess,
  initialEmployee,
}: EmployeeFormSheetProps) {
  const { toast } = useToast();
  const isEdit = Boolean(initialEmployee);

  const [fullName, setFullName] = React.useState(
    initialEmployee?.fullName ?? ""
  );
  const [passportNumber, setPassportNumber] = React.useState(
    initialEmployee?.passportNumber ?? ""
  );
  const [nationality, setNationality] = React.useState(
    initialEmployee?.nationality ?? ""
  );
  const [dateOfBirth, setDateOfBirth] = React.useState(
    initialEmployee?.dateOfBirth
      ? initialEmployee.dateOfBirth.slice(0, 10)
      : ""
  );
  const [mobileNumber, setMobileNumber] = React.useState(
    initialEmployee?.mobileNumber ?? "+971 "
  );
  const [emergencyContact, setEmergencyContact] = React.useState(
    initialEmployee?.emergencyContact ?? ""
  );
  const [joiningDate, setJoiningDate] = React.useState(
    initialEmployee?.joiningDate
      ? initialEmployee.joiningDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [jobDesignation, setJobDesignation] = React.useState(
    initialEmployee?.jobDesignation ?? ""
  );
  const [employmentStatus, setEmploymentStatus] = React.useState(
    initialEmployee?.employmentStatus ?? "ACTIVE"
  );
  const [basicSalary, setBasicSalary] = React.useState(
    initialEmployee ? String(initialEmployee.basicSalary) : "0"
  );
  const [allowances, setAllowances] = React.useState(
    initialEmployee ? String(initialEmployee.allowances) : "0"
  );
  const [previousSalaryBalance, setPreviousSalaryBalance] = React.useState(
    initialEmployee ? String(initialEmployee.previousSalaryBalance ?? 0) : "0"
  );

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isSalaryStopped =
    employmentStatus === "RESIGNED" || employmentStatus === "TERMINATED";
  const totalSalary = isSalaryStopped
    ? 0
    : (Number(basicSalary) || 0) + (Number(allowances) || 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const url = isEdit
        ? `/api/employees/${initialEmployee!.id}`
        : "/api/employees";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          passportNumber,
          nationality,
          dateOfBirth,
          mobileNumber,
          emergencyContact,
          joiningDate,
          jobDesignation,
          employmentStatus,
          basicSalary: Number(basicSalary || 0),
          allowances: Number(allowances || 0),
          previousSalaryBalance: Number(previousSalaryBalance || 0),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save employee.");
        return;
      }

      toast({
        tone: "success",
        title: isEdit ? "Employee Updated" : "Employee Created",
        description: `${fullName} saved.`,
      });
      onOpenChange(false);
      onSuccess();
    } catch {
      setError("Network error while saving employee.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="md:max-w-xl">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
              <UserCheck className="size-4" />
            </span>
            <div>
              <SheetTitle>
                {isEdit ? "Edit Employee Profile" : "Add New Employee"}
              </SheetTitle>
              <SheetDescription>
                Staff profile and salary breakdown.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <ErrorMessage message={error} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="emp-name">Full Name *</Label>
                <Input
                  id="emp-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-pass">Passport Number *</Label>
                <Input
                  id="emp-pass"
                  required
                  value={passportNumber}
                  onChange={(e) => setPassportNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="emp-nat">Nationality *</Label>
                <Select
                  id="emp-nat"
                  required
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                >
                  <option value="">Select nationality...</option>
                  <optgroup label="Top Countries">
                    {TOP_NATIONALITIES.map((n) => (
                      <option key={n.code} value={n.name}>
                        {n.flag} {n.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="All Other Countries (A–Z)">
                    {OTHER_NATIONALITIES.map((n) => (
                      <option key={n.code} value={n.name}>
                        {n.flag} {n.name}
                      </option>
                    ))}
                  </optgroup>
                  {nationality &&
                    ![...TOP_NATIONALITIES, ...OTHER_NATIONALITIES].some(
                      (n) => n.name.toLowerCase() === nationality.toLowerCase()
                    ) && <option value={nationality}>{nationality}</option>}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-dob">Date of Birth</Label>
                <DateInput
                  id="emp-dob"
                  value={dateOfBirth}
                  onChange={setDateOfBirth}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="emp-mob">Mobile Number *</Label>
                <Input
                  id="emp-mob"
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-emerg">Emergency Contact</Label>
                <Input
                  id="emp-emerg"
                  placeholder="Name & phone"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="emp-join">Joining Date *</Label>
                <DateInput
                  id="emp-join"
                  required
                  value={joiningDate}
                  onChange={setJoiningDate}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-status">Employment Status</Label>
                <Select
                  id="emp-status"
                  value={employmentStatus}
                  onChange={(e) => setEmploymentStatus(e.target.value)}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="PROBATION">Probation</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="RESIGNED">Resigned</option>
                  <option value="TERMINATED">Terminated</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="emp-desig">Job Designation *</Label>
              <Input
                id="emp-desig"
                required
                placeholder="Master Tailor, Operations Manager..."
                value={jobDesignation}
                onChange={(e) => setJobDesignation(e.target.value)}
              />
            </div>

            {/* Salary Breakdown */}
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="emp-basic">Basic Salary (AED) *</Label>
                  <Input
                    id="emp-basic"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={basicSalary}
                    onChange={(e) => setBasicSalary(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-allow">Allowances (AED)</Label>
                  <Input
                    id="emp-allow"
                    type="number"
                    min="0"
                    step="0.01"
                    value={allowances}
                    onChange={(e) => setAllowances(e.target.value)}
                  />
                </div>
              </div>
              {isSalaryStopped && (
                <div className="rounded-lg border border-amber-300/70 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
                  Employee is {employmentStatus.toLowerCase()} — monthly salary
                  is not counted automatically.
                </div>
              )}
              <div className="flex items-center justify-between border-t border-border pt-2 text-sm">
                <span className="font-medium text-muted-foreground">
                  Total Monthly Salary
                </span>
                <span className="font-mono font-semibold text-foreground">
                  {formatAED(totalSalary)}
                </span>
              </div>
              <div className="space-y-1.5 border-t border-border pt-2.5">
                <Label htmlFor="emp-prev-balance">
                  Previous Salary Balance Fund (AED)
                </Label>
                <Input
                  id="emp-prev-balance"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={previousSalaryBalance}
                  onChange={(e) => setPreviousSalaryBalance(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  Optional unpaid or pending balance fund from previous salary.
                </p>
              </div>
            </div>
          </div>

          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Create Employee"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
