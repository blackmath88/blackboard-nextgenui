#![no_std]
#![crate_type = "cdylib"]

#[panic_handler]
fn panic(_: &core::panic::PanicInfo<'_>) -> ! {
    core::arch::wasm32::unreachable()
}

// Single-threaded Wasm instance; the host validates inputs before calling.
static mut INPUT: [(i32, i32); 10] = [(0, 0); 10];
static mut CODES: [usize; 1 << 20] = [0; 1 << 20];
static mut CHECKED: usize = 0;
static mut COUNT: usize = 0;

#[no_mangle]
pub extern "C" fn set(i: usize, w: i32, a: i32, b: i32) {
    unsafe { INPUT[i] = (w, a - b) }
}

#[no_mangle]
pub extern "C" fn run(n: usize, limit: usize) -> i32 {
    unsafe {
        CHECKED = 0;
        COUNT = 0;
        let mut initial = 0;
        for i in 0..n {
            let (w, delta) = INPUT[i];
            initial += w * delta;
        }
        if initial == 0 { return if (0..n).all(|i| INPUT[i].0 == 0) { -3 } else { -2 }; }

        let mut best = i32::MAX;
        let mut ties = 0;
        for code in 1..(1usize << (2 * n)) {
            if CHECKED >= limit { return -4; }
            let mut bits = code;
            let (mut margin, mut dist) = (0, 0);
            for i in (0..n).rev() {
                let (w, delta) = INPUT[i];
                let x = (bits & 3) as i32;
                bits >>= 2;
                margin += x * delta;
                dist += (x - w).abs();
            }
            CHECKED += 1;
            if margin * initial >= 0 { continue; }
            if dist < best {
                best = dist;
                ties = 0;
            }
            if dist == best {
                CODES[ties] = code;
                ties += 1;
            }
        }
        COUNT = ties;
        if ties == 0 { -1 } else { best }
    }
}

#[no_mangle]
pub extern "C" fn checked() -> usize { unsafe { CHECKED } }

#[no_mangle]
pub extern "C" fn count() -> usize { unsafe { COUNT } }

#[no_mangle]
pub extern "C" fn at(i: usize) -> usize {
    unsafe { if i < COUNT { CODES[i] } else { 0 } }
}
