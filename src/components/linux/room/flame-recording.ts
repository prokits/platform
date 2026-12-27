// Profiles taken on gull with `perf record --call-graph dwarf`, 28 December 2026, with the names from libc6-dbg.
export const recordedFlames = {
  /** station-api while eight days were asked for. */
  api: `55	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal
25	p station-api;p answer;p day;p seconds_of;l __GI___timegm64;l __mktime_internal;l ranged_convert;l convert_time;l __GI___gmtime64_r;l __tz_convert;l __offtime
22	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI__IO_sputbackc
16	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal
12	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal;l str_to_mpn;l str_to_mpn.part.0.constprop.0;l __x86.get_pc_thunk.di
11	p station-api;p answer;p day;p seconds_of;l __GI_strptime;l __strptime_internal
10	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal;l __mpn_construct_double
10	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l char_buffer_rewind;l char_buffer_start
10	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal;l __mpn_lshift
7	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal;l __GI_memcpy;l offset_0x23100@plt
6	p station-api;p answer;p day;p seconds_of;l __GI___timegm64;l __mktime_internal;l ranged_convert;l convert_time;l __GI___gmtime64_r;l __tz_convert;l __x86.get_pc_thunk.bx
6	p station-api;p answer;p day;p seconds_of;l __GI___timegm64;l __mktime_internal;l isdst_differ
5	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal;l __GI_memcpy
5	p station-api;p answer;p day;p seconds_of
3	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal;l __GI_strlen
2	p station-api;p answer;p day;p seconds_of;l __GI_strptime;l .L422;l day_of_the_week;l __x86.get_pc_thunk.si
2	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l char_buffer_error
2	p station-api;l no name, vdso;k __irqentry_text_end;k do_SYSENTER_32;k do_fast_syscall_32;k __do_fast_syscall_32;k ia32_sys_call;k __ia32_sys_read;k ksys_read;k vfs_read;k ext4_file_read_iter;k generic_file_read_iter;k filemap_read;k page_cache_async_ra;k ondemand_readahead;k page_cache_ra_order;k do_page_cache_ra;k page_cache_ra_unbounded;k read_pages;k blk_finish_plug;k __blk_flush_plug;k blk_mq_flush_plug_list;k blk_mq_flush_plug_list.part.0;k blk_mq_sched_insert_requests;k blk_mq_run_hw_queue;k __blk_mq_delay_run_hw_queue;k __blk_mq_run_hw_queue;k blk_mq_sched_dispatch_requests;k __blk_mq_sched_dispatch_requests;k blk_mq_do_dispatch_sched;k blk_mq_dispatch_rq_list;k scsi_queue_rq;k ata_scsi_queuecmd;k _raw_spin_unlock_irqrestore
2	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal;l round_and_return;l __x86.get_pc_thunk.bp
2	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l _IO_strfile_read
1	p station-api;l no name, stack;l __memcpy_ia32
1	p station-api;l no name, vdso;k __irqentry_text_end;k do_SYSENTER_32;k do_fast_syscall_32;k __do_fast_syscall_32;k ia32_sys_call;k __ia32_sys_read;k ksys_read;k vfs_read;k ext4_file_read_iter;k generic_file_read_iter;k filemap_read;k page_cache_sync_ra;k ondemand_readahead;k page_cache_ra_order;k do_page_cache_ra;k page_cache_ra_unbounded;k read_pages;k blk_finish_plug;k __blk_flush_plug;k blk_mq_flush_plug_list;k blk_mq_flush_plug_list.part.0;k blk_mq_sched_insert_requests;k blk_mq_run_hw_queue;k __blk_mq_delay_run_hw_queue;k __blk_mq_run_hw_queue;k blk_mq_sched_dispatch_requests;k __blk_mq_sched_dispatch_requests;k blk_mq_do_dispatch_sched;k blk_mq_dispatch_rq_list;k scsi_queue_rq;k ata_scsi_queuecmd;k _raw_spin_unlock_irqrestore
1	p station-api;p answer;p day
1	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l _IO_strfile_read;l _IO_str_init_static_internal
1	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal
1	p station-api;l no name, vdso;k __irqentry_text_end;k do_SYSENTER_32;k do_fast_syscall_32;k __do_fast_syscall_32;k ia32_sys_call;k __ia32_sys_read;k ksys_read;k vfs_read;k ext4_file_read_iter;k generic_file_read_iter;k filemap_read;k page_cache_async_ra;k ondemand_readahead;k page_cache_ra_order;k do_page_cache_ra;k page_cache_ra_unbounded;k filemap_add_folio;k folio_add_lru;k folio_batch_move_lru;k _raw_spin_unlock_irqrestore
1	p station-api;p answer;p day;p seconds_of;l __GI___timegm64;l __mktime_internal;l ranged_convert;l convert_time;l __GI___gmtime64_r;l __tz_convert
1	p station-api;p answer;p day;l _IO_fgets;l __GI__IO_getline;l __GI__IO_getline_info
1	p station-api;p answer;p day;p seconds_of;l __GI___timegm64
1	p station-api;p answer;p day;p seconds_of;l __GI_strptime
1	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal;l __x86.get_pc_thunk.ax
1	p station-api;p answer;p day;p seconds_of;l __GI___timegm64;l __mktime_internal;l ranged_convert;l convert_time;l __GI___gmtime64_r;l __tz_convert;l tzset_internal;l __x86.get_pc_thunk.bx
1	p station-api;l no name, vdso;k __irqentry_text_end;k do_SYSENTER_32;k do_fast_syscall_32;k __do_fast_syscall_32;k ia32_sys_call;k __ia32_sys_read;k ksys_read;k vfs_read;k ext4_file_read_iter;k generic_file_read_iter;k filemap_read;k page_cache_async_ra;k ondemand_readahead;k page_cache_ra_order;k do_page_cache_ra;k page_cache_ra_unbounded;k filemap_add_folio;k __filemap_add_folio;k _raw_spin_unlock_irq
1	p station-api;p answer;p day;l _IO_fgets
1	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf
1	p station-api;p answer;p day;p parse;l __GI___isoc23_sscanf;l __vfscanf_internal;l scratch_buffer_set_array_size;l __GI___libc_scratch_buffer_set_array_size
1	p station-api;l no name, vdso;k __irqentry_text_end;k do_SYSENTER_32;k do_fast_syscall_32;k __do_fast_syscall_32;k ia32_sys_call;k __ia32_sys_read;k ksys_read;k vfs_read;k ext4_file_read_iter;k generic_file_read_iter;k filemap_read;k page_cache_async_ra;k ondemand_readahead;k page_cache_ra_order;k do_page_cache_ra;k page_cache_ra_unbounded;k read_pages;k ext4_readahead;k ext4_mpage_readpages;k submit_bio;k submit_bio_noacct;k submit_bio_noacct_nocheck;k __submit_bio;k blk_mq_submit_bio;k __bio_split_to_limits
`,
  /** gusts, which reads one day: lab/internals/gusts.c. */
  gusts: `192	p gusts;p _start;l __libc_start_main_impl;l __libc_start_call_main;p main;p highest;l __isoc99_sscanf;l _IO_str_init_static_internal;l __strlen_ia32
2	p gusts;l __vfscanf_internal;l __GI___strtod_internal;l __GI_____strtod_l_internal
1	p gusts;p _start;l __libc_start_main_impl;l __libc_start_call_main;p main;p highest;l __isoc99_sscanf;l _IO_str_init_static_internal
`,
};
