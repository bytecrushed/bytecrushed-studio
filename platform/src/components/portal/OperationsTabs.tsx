'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ColumnDef } from '@tanstack/react-table';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';
import { DataTable } from './DataTable';
import { MediaPickerModal } from './MediaPickerModal';

const productSchema = z.object({
  name: z.string().min(2, 'Product name required'),
  category: z.string().min(1),
  price: z.coerce.number().min(0),
  stock: z.coerce.number().int().min(0),
  description: z.string().optional(),
  imageUrl: z.string().optional()
});

const blogSchema = z.object({
  title: z.string().min(3, 'Title required'),
  category: z.string().min(1),
  status: z.enum(['draft', 'scheduled', 'published']),
  publishedAt: z.string().min(4),
  excerpt: z.string().optional(),
  body: z.string().optional(),
  coverImage: z.string().optional()
});

export function StoreModuleTab({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['portal-module', slug, 'store'],
    queryFn: async () => {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/store`);
      if (!res.ok) throw new Error('Could not load store');
      return res.json();
    }
  });

  const form = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: { name: '', category: 'General', price: 15, stock: 10, description: '', imageUrl: '' }
  });

  async function onSubmit(values: z.infer<typeof productSchema>) {
    const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/store`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values)
    });
    if (!res.ok) {
      toast.error('Could not add product');
      return;
    }
    form.reset();
    toast.success(`Added "${values.name}"`);
    qc.invalidateQueries({ queryKey: ['portal-module', slug, 'store'] });
    qc.invalidateQueries({ queryKey: ['portal-overview', slug] });
  }

  async function updateOrderStatus(id: string, status: string) {
    const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/store`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, entity: 'order', status })
    });
    if (res.ok) {
      toast.success(`Order marked ${status}`);
      qc.invalidateQueries({ queryKey: ['portal-module', slug, 'store'] });
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/store?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE'
    });
    toast.success(`Removed "${deleteTarget.name}"`);
    setDeleteTarget(null);
    qc.invalidateQueries({ queryKey: ['portal-module', slug, 'store'] });
  }

  const productCols: ColumnDef<any>[] = [
    { accessorKey: 'name', header: 'Product' },
    { accessorKey: 'category', header: 'Category' },
    {
      accessorKey: 'price',
      header: 'Price',
      cell: ({ row }) => `£${Number(row.original.price || 0).toFixed(2)}`
    },
    { accessorKey: 'stock', header: 'Stock' },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDeleteTarget({ id: row.original.id, name: row.original.name })}
          className="text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )
    }
  ];

  const orderCols: ColumnDef<any>[] = [
    { accessorKey: 'id', header: 'Order Ref' },
    { accessorKey: 'customer_email', header: 'Customer' },
    {
      accessorKey: 'total',
      header: 'Total',
      cell: ({ row }) => `£${Number(row.original.total || 0).toFixed(2)}`
    },
    { accessorKey: 'fulfilment_type', header: 'Fulfilment' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <select
          value={row.original.status}
          onChange={(e) => updateOrderStatus(row.original.id, e.target.value)}
          className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs"
        >
          {['awaiting_payment', 'paid', 'shipped', 'completed', 'return_requested', 'refunded', 'cancelled'].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="bc-surface rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Add Product</h3>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-4 grid gap-3 sm:grid-cols-4">
          <input {...form.register('name')} placeholder="Product name" className="bc-input sm:col-span-2" />
          <input {...form.register('category')} placeholder="Category" className="bc-input" />
          <div className="grid grid-cols-2 gap-2">
            <input {...form.register('price')} type="number" step="0.01" placeholder="£ Price" className="bc-input" />
            <input {...form.register('stock')} type="number" placeholder="Stock" className="bc-input" />
          </div>
          <input {...form.register('description')} placeholder="Short description" className="bc-input sm:col-span-2" />
          <button
            type="button"
            onClick={() => setMediaOpen(true)}
            className="bc-btn-outline !text-xs"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {form.watch('imageUrl') ? 'Image Selected' : 'Choose Image'}
          </button>
          <button type="submit" className="bc-btn-primary !text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </button>
        </form>
      </div>

      <div className="bc-surface rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Products ({data?.products?.length || 0})</h3>
        <DataTable columns={productCols} data={data?.products || []} searchPlaceholder="Search products..." />
      </div>

      <div className="bc-surface rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Orders ({data?.orders?.length || 0})</h3>
        <DataTable columns={orderCols} data={data?.orders || []} searchPlaceholder="Search orders..." emptyText="No customer orders yet." />
      </div>

      <MediaPickerModal
        slug={slug}
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        onSelect={(url) => form.setValue('imageUrl', url)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete product?"
        description={`Remove "${deleteTarget?.name}" from your live online shop?`}
        confirmLabel="Delete Product"
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export function BlogModuleTab({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['portal-module', slug, 'blog'],
    queryFn: async () => {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/blog`);
      if (!res.ok) throw new Error('Could not load blog');
      return res.json();
    }
  });

  const form = useForm({
    resolver: zodResolver(blogSchema),
    defaultValues: {
      title: '',
      category: 'Journal',
      status: 'draft' as const,
      publishedAt: new Date().toISOString().slice(0, 10),
      excerpt: '',
      body: '',
      coverImage: ''
    }
  });

  async function onSubmit(values: z.infer<typeof blogSchema>) {
    const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/blog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values)
    });
    if (!res.ok) return toast.error('Could not save post');
    form.reset();
    toast.success(`Saved post as ${values.status}`);
    qc.invalidateQueries({ queryKey: ['portal-module', slug, 'blog'] });
  }

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/blog`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    });
    toast.success(`Article marked ${status}`);
    qc.invalidateQueries({ queryKey: ['portal-module', slug, 'blog'] });
  }

  async function confirmDelete() {
    if (!deleteId) return;
    await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/blog?id=${encodeURIComponent(deleteId)}`, {
      method: 'DELETE'
    });
    setDeleteId(null);
    toast.success('Post deleted');
    qc.invalidateQueries({ queryKey: ['portal-module', slug, 'blog'] });
  }

  const columns: ColumnDef<any>[] = [
    { accessorKey: 'title', header: 'Article' },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'published_at', header: 'Publish Date' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <select
          value={row.original.status}
          onChange={(e) => updateStatus(row.original.id, e.target.value)}
          className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs"
        >
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="published">Published</option>
        </select>
      )
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setDeleteId(row.original.id)}
          className="text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="bc-surface rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Write Article (Draft / Scheduled / Published)</h3>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <input {...form.register('title')} placeholder="Article headline" className="bc-input sm:col-span-2" />
            <select {...form.register('status')} className="bc-input">
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
              <option value="published">Published</option>
            </select>
            <input {...form.register('publishedAt')} type="date" className="bc-input" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input {...form.register('category')} placeholder="Category" className="bc-input" />
            <input {...form.register('excerpt')} placeholder="Short summary" className="bc-input sm:col-span-2" />
          </div>
          <textarea {...form.register('body')} rows={4} placeholder="Write article content..." className="bc-input" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setMediaOpen(true)} className="bc-btn-outline !text-xs">
              <ImagePlus className="h-3.5 w-3.5" />
              {form.watch('coverImage') ? 'Cover Image Ready' : 'Pick Cover Image'}
            </button>
            <button type="submit" className="bc-btn-primary !text-xs">
              <Plus className="h-3.5 w-3.5" />
              Save Article
            </button>
          </div>
        </form>
      </div>

      <div className="bc-surface rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Articles ({data?.posts?.length || 0})</h3>
        <DataTable columns={columns} data={data?.posts || []} searchPlaceholder="Search articles..." />
      </div>

      <MediaPickerModal slug={slug} open={mediaOpen} onClose={() => setMediaOpen(false)} onSelect={(url) => form.setValue('coverImage', url)} />
      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete article?"
        description="This permanently removes the article from your website."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export function BookingsModuleTab({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [durationMins, setDurationMins] = useState(60);
  const [price, setPrice] = useState(50);

  const { data } = useQuery({
    queryKey: ['portal-module', slug, 'bookings'],
    queryFn: async () => {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/bookings`);
      if (!res.ok) throw new Error('Could not load bookings');
      return res.json();
    }
  });

  async function addService(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, durationMins, price })
    });
    if (res.ok) {
      setName('');
      toast.success('Booking service added');
      qc.invalidateQueries({ queryKey: ['portal-module', slug, 'bookings'] });
    }
  }

  async function updateBooking(id: string, status: string) {
    await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/bookings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    });
    toast.success(`Booking marked ${status}`);
    qc.invalidateQueries({ queryKey: ['portal-module', slug, 'bookings'] });
  }

  const bookingCols: ColumnDef<any>[] = [
    { accessorKey: 'customer_name', header: 'Client' },
    { accessorKey: 'customer_email', header: 'Email' },
    { accessorKey: 'requested_date', header: 'Date' },
    { accessorKey: 'requested_time', header: 'Time' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <select
          value={row.original.status}
          onChange={(e) => updateBooking(row.original.id, e.target.value)}
          className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs"
        >
          {['pending', 'confirmed', 'completed', 'cancelled'].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="bc-surface rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Add Bookable Service</h3>
        <form onSubmit={addService} className="mt-3 grid gap-3 sm:grid-cols-4">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Service name" className="bc-input sm:col-span-2" required />
          <input type="number" value={durationMins} onChange={(e) => setDurationMins(Number(e.target.value))} placeholder="Mins" className="bc-input" />
          <div className="flex gap-2">
            <input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} placeholder="£" className="bc-input w-24" />
            <button type="submit" className="bc-btn-primary flex-1 !text-xs">Add</button>
          </div>
        </form>
      </div>

      <div className="bc-surface rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Appointments ({data?.bookings?.length || 0})</h3>
        <DataTable columns={bookingCols} data={data?.bookings || []} searchPlaceholder="Search bookings..." emptyText="No appointments requested yet." />
      </div>
    </div>
  );
}

export function InboxNewsletterTab({ slug, canContact, canNewsletter }: { slug: string; canContact: boolean; canNewsletter: boolean }) {
  const qc = useQueryClient();

  const { data: contactData } = useQuery({
    queryKey: ['portal-module', slug, 'contact'],
    queryFn: async () => (await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/contact`)).json(),
    enabled: canContact
  });

  const { data: newsData } = useQuery({
    queryKey: ['portal-module', slug, 'newsletter'],
    queryFn: async () => (await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/newsletter`)).json(),
    enabled: canNewsletter
  });

  async function updateEnquiry(id: string, status: string) {
    await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/contact`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    });
    toast.success(`Enquiry marked ${status}`);
    qc.invalidateQueries({ queryKey: ['portal-module', slug, 'contact'] });
  }

  const enquiryCols: ColumnDef<any>[] = [
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'email', header: 'Email' },
    { accessorKey: 'message', header: 'Message' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <select
          value={row.original.status}
          onChange={(e) => updateEnquiry(row.original.id, e.target.value)}
          className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs"
        >
          {['new', 'replied', 'archived'].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      )
    }
  ];

  const subCols: ColumnDef<any>[] = [
    { accessorKey: 'email', header: 'Subscriber Email' },
    { accessorKey: 'status', header: 'Status' }
  ];

  return (
    <div className="space-y-6">
      {canContact ? (
        <div className="bc-surface rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--ink)]">
            Customer Enquiries ({contactData?.submissions?.length || 0})
          </h3>
          <DataTable columns={enquiryCols} data={contactData?.submissions || []} searchPlaceholder="Filter enquiries..." emptyText="No enquiries received yet." />
        </div>
      ) : null}

      {canNewsletter ? (
        <div className="bc-surface rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--ink)]">
            Newsletter Subscribers ({newsData?.subscribers?.length || 0})
          </h3>
          <DataTable columns={subCols} data={newsData?.subscribers || []} searchPlaceholder="Search subscribers..." emptyText="No subscribers yet." />
        </div>
      ) : null}
    </div>
  );
}

export function EventsJobsTab({ slug, canEvents, canJobs }: { slug: string; canEvents: boolean; canJobs: boolean }) {
  const qc = useQueryClient();
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobSalary, setJobSalary] = useState('');

  const { data: eventsData } = useQuery({
    queryKey: ['portal-module', slug, 'events'],
    queryFn: async () => (await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/events`)).json(),
    enabled: canEvents
  });

  const { data: jobsData } = useQuery({
    queryKey: ['portal-module', slug, 'jobs'],
    queryFn: async () => (await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/jobs`)).json(),
    enabled: canJobs
  });

  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: eventTitle, date: eventDate })
    });
    if (res.ok) {
      setEventTitle('');
      setEventDate('');
      toast.success('Event published');
      qc.invalidateQueries({ queryKey: ['portal-module', slug, 'events'] });
    }
  }

  async function addJob(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/modules/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: jobTitle, salary: jobSalary })
    });
    if (res.ok) {
      setJobTitle('');
      setJobSalary('');
      toast.success('Role published');
      qc.invalidateQueries({ queryKey: ['portal-module', slug, 'jobs'] });
    }
  }

  return (
    <div className="space-y-6">
      {canEvents ? (
        <div className="bc-surface rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--ink)]">Events &amp; RSVPs ({eventsData?.events?.length || 0})</h3>
          <form onSubmit={addEvent} className="grid gap-3 sm:grid-cols-3">
            <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Event title" className="bc-input" required />
            <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="bc-input" required />
            <button type="submit" className="bc-btn-primary !text-xs">Add Event</button>
          </form>
          <DataTable
            columns={[
              { accessorKey: 'title', header: 'Event' },
              { accessorKey: 'date', header: 'Date' },
              { accessorKey: 'location', header: 'Location' },
              { accessorKey: 'capacity', header: 'Capacity' }
            ]}
            data={eventsData?.events || []}
            emptyText="No upcoming events."
          />
        </div>
      ) : null}

      {canJobs ? (
        <div className="bc-surface rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--ink)]">Open Roles ({jobsData?.jobs?.length || 0})</h3>
          <form onSubmit={addJob} className="grid gap-3 sm:grid-cols-3">
            <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Job role title" className="bc-input" required />
            <input value={jobSalary} onChange={(e) => setJobSalary(e.target.value)} placeholder="Salary (e.g. £35,000)" className="bc-input" />
            <button type="submit" className="bc-btn-primary !text-xs">Post Role</button>
          </form>
          <DataTable
            columns={[
              { accessorKey: 'title', header: 'Role' },
              { accessorKey: 'location', header: 'Location' },
              { accessorKey: 'salary', header: 'Salary' }
            ]}
            data={jobsData?.jobs || []}
            emptyText="No open roles."
          />
        </div>
      ) : null}
    </div>
  );
}
