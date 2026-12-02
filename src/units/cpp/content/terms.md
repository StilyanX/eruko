# C++ terms

Each keyword, and each standard, CUDA and CUB name the course's code uses, with its meaning in one sentence, shown in a box at the term. One line each: the term in backticks, a colon, the meaning. Written from cppreference, NVIDIA's CUDA references and the CCCL docs; the build fails on a term the code uses with no line here, and on a line no code uses.

`__CUDA_ARCH__`: A macro defined only while compiling GPU code, holding the target compute capability times 100.
`__LINE__`: Expands to the current line number in the source file as an integer.
`__ballot_sync`: Has each listed warp thread test a condition and returns a 32-bit mask whose bit n is set when thread n's condition was true.
`__builtin_LINE`: Returns a source line number; as a default argument it gives the line of the call.
`__constant__`: Places a variable in the GPU's small, cached, read-only constant memory, which the host fills before kernels read it.
`__cvta_generic_to_shared`: Converts a general pointer into shared memory into the shorter address number that shared-memory instructions use.
`__device__`: Marks a function as GPU code callable from other GPU code, or a variable as stored in GPU global memory.
`__ffs`: Returns the position of the lowest set bit of an integer, counting from 1, or zero when no bit is set.
`__float128`: A compiler extension type for 128-bit quadruple-precision floating-point numbers, with about 33 significant decimal digits.
`__float_as_uint`: Returns the raw bits of a float as an unsigned int, unchanged.
`__fmaf_rn`: Computes x times y plus z as one operation in single precision, rounding once to the nearest value.
`__fmul_rn`: Multiplies two floats rounding to the nearest value, and is never merged with a following addition into a fused multiply-add.
`__global__`: Marks a function as a kernel: GPU code launched from the CPU with a grid of threads, returning void.
`__host__`: Marks a function as CPU code; with __device__ as well, the function is compiled for both CPU and GPU.
`__launch_bounds__`: Tells the compiler the most threads per block a kernel will be launched with, and optionally the fewest blocks per multiprocessor, so it limits registers.
`__ldg`: Loads a value through the read-only data cache, for memory that does not change while the kernel runs.
`__managed__`: Declares a variable in unified memory that both CPU and GPU code can read and write by the same name.
`__match_any_sync`: Returns to each thread in the mask a bitmask of the threads in the mask that passed the same value as it.
`__maxnreg__`: Sets the most registers each thread of a kernel may use.
`__popc`: Returns how many bits are set to 1 in an unsigned integer.
`__reduce_max_sync`: Returns the largest of the values passed by the threads in the mask, to each of those threads.
`__shared__`: Declares a variable in shared memory, held once per block and readable and writable by all threads of that block.
`__shfl_down_sync`: Gives each thread the value held by the thread a given distance higher in its warp; threads without one keep their own.
`__shfl_sync`: Gives each thread the value held by a chosen thread of its warp.
`__shfl_xor_sync`: Gives each thread the value held by the thread whose lane number is its own with the given bits flipped.
`__syncthreads`: Waits until every thread in the block reaches this point and makes their earlier shared and global memory writes visible to the block.
`__syncwarp`: Waits until every thread of the warp named in the mask, all by default, reaches this point, and orders their memory accesses across it.
`__threadfence`: Makes every thread on the device see the calling thread's earlier memory writes as happening before its later ones, and keeps its reads in order.
`__threadfence_block`: Makes every thread in the block see the calling thread's earlier memory writes as happening before its later ones, and keeps its reads in order.
`alignas`: Sets the alignment of a variable or type, so its address is a multiple of the given byte count or of another type's alignment.
`alignof`: Gives the alignment of a type in bytes: the number its objects' addresses must be a multiple of.
`and`: Another spelling of the logical and operator &&, true only when both sides are true.
`atomicAdd`: Adds a value to a number in GPU memory as one uninterrupted step, so simultaneous adds are never lost, and returns the old number.
`atomicMax`: Replaces a number in GPU memory with the larger of it and a given value, as one uninterrupted step, and returns the old number.
`auto`: Lets the compiler work out a type: a variable's from its initial value, a function's return type, or a parameter's, making a template.
`blockDim`: The built-in GPU variable holding the number of threads in each block along x, y and z.
`blockIdx`: The built-in GPU variable holding the position of the current block within the grid along x, y and z.
`bool`: The type with exactly two values, true and false.
`break`: Leaves the nearest enclosing loop or switch at once and continues with the statement after it.
`case`: Marks a label inside a switch where execution jumps when the switched value equals the label's constant.
`catch`: Starts a handler after a try block that runs when an exception of the matching type is thrown inside that block.
`char`: The smallest integer type, one byte in size, used to hold a single character of text.
`char16_t`: The character type for UTF-16 code units, the type of each element of a u"..." string.
`char32_t`: The character type for UTF-32 code units, the type of each element of a U"..." string.
`char8_t`: The character type for UTF-8 code units, the type of each element of a u8"..." string.
`class`: Defines a new type whose members are private unless marked otherwise; also introduces a template type parameter, and with enum makes a scoped enumeration.
`co_await`: Suspends the running coroutine until the awaited operation is ready, then resumes it and gives the operation's result.
`co_return`: Finishes a coroutine, optionally handing back a final value.
`co_yield`: Hands a value out of a coroutine and suspends it until the caller asks for the next one.
`concept`: Declares a named set of compile-time requirements on template arguments that a type must meet to be accepted.
`const`: Marks a value as unchangeable after it is set; after a member function's parameters, it promises the function leaves its object unchanged.
`const_cast`: Converts a pointer or reference to the same type with const or volatile added or removed.
`consteval`: Marks a function that must run at compile time; every call has to produce a constant.
`constexpr`: Marks a variable whose value is fixed at compile time, or a function that can run at compile time when given constant arguments.
`constinit`: Requires a static or thread-local variable to be set up at compile time, while still letting the program change it later.
`continue`: Skips the rest of the current loop iteration and goes to the next one.
`cub::BlockReduce`: A CUB class template with which all threads of a block combine their values into one result, held by thread 0.
`cuda::atomic_ref`: A class template that performs atomic operations on an existing object, with a chosen thread scope saying which threads must see them.
`cuda::atomic_thread_fence`: Orders the calling thread's memory reads and writes around this point by a memory order, as seen by threads within a chosen scope.
`cuda::maximum`: A function object type whose call returns the larger of its two arguments.
`cuda::memory_order_acquire`: The memory order for a load: reads and writes after it cannot be moved before it, so it sees writes released by another thread.
`cuda::memory_order_relaxed`: The memory order that makes an operation atomic but places no ordering on other memory reads and writes around it.
`cuda::memory_order_release`: The memory order for a store: reads and writes before it cannot be moved after it, so an acquiring thread sees them.
`cuda::memory_order_seq_cst`: The strongest memory order: acquire and release combined, with all such operations appearing in one order agreed by every thread.
`cuda::std::array`: The fixed-size array type of the CUDA C++ library, the same as std::array but usable in both host and GPU code.
`cuda::std::clamp`: Returns the value limited to lie between a lower and an upper bound, in a version that also runs in GPU code.
`cuda::std::complex`: A number with a real and an imaginary part, both of a given floating-point type, usable in GPU and CPU code.
`cuda::std::conj`: Returns the complex conjugate of a number, the same real part with the imaginary part's sign flipped, in GPU or CPU code.
`cuda::std::fabs`: Returns the absolute value of a floating-point number, in a version that also runs in GPU code.
`cuda::std::span`: A view of a run of objects held side by side in memory, giving a pointer and a length, usable in GPU code.
`cuda::thread_scope_`: The family of names that set which threads an atomic operation or memory fence must stay consistent with: thread, block, device or system.
`cuda::thread_scope_block`: The scope covering the threads of one block: an operation with it is kept consistent only for threads in the same block.
`cuda::thread_scope_device`: The scope covering every thread on one GPU: an operation with it is kept consistent for all threads on that device.
`cudaDevAttrClockRate`: The device attribute giving the GPU's peak core clock frequency in kilohertz.
`cudaDevAttrGlobalMemoryBusWidth`: The device attribute giving the width of the GPU's global memory bus in bits.
`cudaDevAttrMaxBlockDimX`: The device attribute giving the largest number of threads a block may have along x.
`cudaDevAttrMaxBlockDimY`: The device attribute giving the largest number of threads a block may have along y.
`cudaDevAttrMaxBlockDimZ`: The device attribute giving the largest number of threads a block may have along z.
`cudaDevAttrMaxThreadsPerBlock`: The device attribute giving the largest total number of threads one block may have.
`cudaDevAttrMemoryClockRate`: The device attribute giving the GPU memory's peak clock frequency in kilohertz.
`cudaDevAttrMultiProcessorCount`: The device attribute giving the number of streaming multiprocessors on the GPU.
`cudaDeviceAttr`: The enumeration of the GPU properties that cudaDeviceGetAttribute can report, each value naming one property.
`cudaDeviceGetAttribute`: Stores the integer value of one named property of a given GPU into a variable.
`cudaDeviceProp`: A structure holding the properties of one GPU, including its name, memory size and thread limits, filled by cudaGetDeviceProperties.
`cudaDeviceSynchronize`: Makes the host thread wait until all work queued on the GPU has finished, and returns any error that work raised.
`cudaErrorAssert`: The error code returned when an assert failed inside a kernel; the GPU context is then unusable until the process ends.
`cudaErrorInvalidValue`: The error code returned when one or more arguments passed to a CUDA call are outside their allowed range.
`cudaError_t`: The enumeration type of the status codes CUDA runtime functions return, with cudaSuccess meaning no error.
`cudaEventCreate`: Creates a new event, a marker that can be placed in a stream to record when the GPU reaches it.
`cudaEventCreateWithFlags`: Creates a new event with the given flags, such as one that records no time.
`cudaEventDestroy`: Destroys an event and releases its resources.
`cudaEventDisableTiming`: A flag that makes an event record no time, so it costs less and serves only to order work between streams.
`cudaEventRecord`: Places an event in a stream; the event completes when the GPU has finished all work queued before it.
`cudaEventSynchronize`: Makes the host thread wait until a recorded event has completed.
`cudaEvent_t`: The handle type for a CUDA event, used for timing GPU work and waiting on it.
`cudaFree`: Releases GPU memory previously allocated with cudaMalloc, cudaMallocPitch or cudaMallocManaged.
`cudaFreeHost`: Releases page-locked host memory previously allocated with cudaMallocHost.
`cudaFuncAttributes`: A structure describing a compiled kernel, including its registers per thread, shared memory use and largest allowed block size.
`cudaFuncGetAttributes`: Fills a cudaFuncAttributes structure with the properties of a given kernel.
`cudaGetDeviceProperties`: Fills a cudaDeviceProp structure with the properties of a given GPU.
`cudaGetErrorName`: Returns the name of an error code's enumeration constant as text.
`cudaGetLastError`: Returns the last error raised by a CUDA call or kernel launch in this host thread and resets it to cudaSuccess.
`cudaMalloc`: Allocates a block of GPU memory of the given size in bytes and stores its address in a pointer.
`cudaMallocHost`: Allocates page-locked host memory, which the GPU can copy to and from faster than ordinary memory.
`cudaMallocManaged`: Allocates memory reachable through one pointer from both the CPU and the GPU, with the system moving data where it is used.
`cudaMallocPitch`: Allocates GPU memory for a 2D array, padding each row for fast access, and reports the padded row length in bytes.
`cudaMemcpy`: Copies a given number of bytes between host and GPU memory in the stated direction, waiting until the copy is done.
`cudaMemcpy2D`: Copies a rectangle of rows between two memory areas, each with its own row length in bytes.
`cudaMemcpyAsync`: Queues a copy between host and GPU memory on a stream and returns at once, possibly before the copy has finished.
`cudaMemcpyDeviceToHost`: The copy direction value meaning from GPU memory to host memory.
`cudaMemcpyFromSymbol`: Copies data from a __device__ or __constant__ variable on the GPU into host memory.
`cudaMemcpyHostToDevice`: The copy direction value meaning from host memory to GPU memory.
`cudaMemcpyToSymbol`: Copies data from host memory into a __device__ or __constant__ variable on the GPU.
`cudaMemset`: Sets every byte of a block of GPU memory to the same value.
`cudaMemset2D`: Sets every byte of a rectangle within a padded 2D block of GPU memory to the same value.
`cudaOccupancyMaxActiveBlocksPerMultiprocessor`: Reports how many blocks of a kernel can run at once on one multiprocessor, for a given block size and shared memory use.
`cudaStreamCreate`: Creates a new stream, a queue of GPU work that runs in order, and stores its handle.
`cudaStreamDestroy`: Destroys a stream and returns at once; work already placed in it still finishes, and its resources are released afterwards.
`cudaStreamSynchronize`: Makes the CPU wait until all work placed in the given stream has finished.
`cudaStreamWaitEvent`: Makes all work placed in a stream after this call wait until the given event has been reached.
`cudaStream_t`: The type of a handle to a stream, a queue of GPU work that runs in order.
`cudaSuccess`: The error code, equal to zero, that a CUDA call returns when it succeeded.
`decltype`: Gives the type of an expression or of a declared name, without evaluating it; decltype(auto) deduces a type keeping references exactly.
`default`: Marks the switch branch taken when no case matches, or, written as = default, asks the compiler to generate a special member function.
`delete`: Frees an object made with new, delete[] frees an array made with new[], and = delete forbids a function so calling it fails to compile.
`do`: Starts a loop whose body runs once before its condition is first checked, then repeats while the condition is true.
`double`: The floating-point type with double precision, usually 64 bits with about 15 to 16 significant decimal digits.
`dynamic_cast`: Converts a pointer or reference within a class hierarchy, checked while running: a failed pointer conversion gives nullptr, a failed reference conversion throws.
`else`: Introduces the branch an if statement runs when its condition is false.
`enum`: Defines a type with a fixed set of named integer constants; enum class keeps the names inside the type and blocks silent conversion to int.
`explicit`: Stops a constructor or conversion function being used for silent conversions, so the conversion must be written out.
`extern`: Declares a variable or function defined in another file, so this file can use it without making a second copy.
`false`: The bool value meaning untrue, which converts to the integer zero.
`float`: The floating-point type with single precision, usually 32 bits with about 7 significant decimal digits.
`for`: Starts a loop with a start statement, a condition checked before each pass, and a step run after each pass; or loops over a range.
`friend`: Lets a named function or class reach the private and protected members of the class that declares it.
`gridDim`: The built-in GPU variable holding the number of blocks in the grid along x, y and z.
`if`: Runs a statement only when its condition is true; if constexpr and if consteval choose a branch at compile time.
`inline`: Lets a function or variable be defined in several files as one entity; on a static member it allows defining it inside the class.
`int`: The basic signed integer type, at least 16 bits and usually 32.
`long`: Makes an integer type longer: long is at least 32 bits, long long at least 64, and long double a wider floating-point type.
`module`: Has special meaning only at the start of a module declaration or import; elsewhere it is an ordinary name a variable may use.
`mutable`: Lets a member be changed even inside a const object or a const member function.
`namespace`: Opens a named scope for declarations, so names inside it are written with the scope name and :: from outside.
`new`: Creates an object in newly allocated memory and returns a pointer to it; new[] creates an array, and placement new builds at a given address.
`noexcept`: Promises a function throws no exceptions; if one escapes anyway, the program ends.
`not`: Another spelling of the logical negation operator !.
`nullptr`: The null pointer value, of its own type, which converts to any pointer type.
`operator`: Defines what an operator such as +, == or [] does for a class, or, followed by a type, a conversion to that type.
`override`: Marks a member function as replacing a virtual function of a base class; compilation fails if there is none to replace.
`private`: Marks the class members that follow as reachable only from the class's own members and friends.
`public`: Marks the class members that follow as reachable from any code; after a colon in a class head, keeps base members' access unchanged.
`reinterpret_cast`: Converts between unrelated pointer types, or between a pointer and an integer, reusing the bits without any checks.
`requires`: States the conditions a template's types must meet, or, as requires( ) { }, lists expressions that must compile for the condition to hold.
`return`: Ends the function and, where the function gives back a value, hands that value to the caller.
`short`: Makes a signed integer type at least 16 bits wide.
`signed`: Makes an integer type signed, able to hold negative values; signed char is a separate type from char.
`sizeof`: Gives the size in bytes of a type or object at compile time; sizeof... gives the number of items in a parameter pack.
`static`: Makes a member belong to the class itself, a local variable keep its value between calls, or a file-level name private to its file.
`static_assert`: Checks a condition at compile time and stops compilation with an error when it is false.
`static_cast`: Converts a value to another type by a conversion the compiler checks at compile time.
`std::abs`: Returns the absolute value of a number.
`std::accumulate`: Adds every element of a range, one after another, to a start value and returns the total; it takes no execution policy.
`std::adopt_lock`: A tag telling a lock that the mutex is already locked by this thread, so it only takes over unlocking.
`std::all_of`: Returns whether a test is true for every element of a range, and true for an empty range.
`std::allocator`: The default allocator, which gets and frees raw memory for objects of one type without creating or destroying the objects.
`std::allocator_traits`: A uniform interface for using any allocator, filling in the standard behaviour for anything the allocator leaves out.
`std::apply`: Calls a function with the elements of a tuple as its arguments.
`std::array`: A fixed-size array whose length is part of its type, held in place without separate allocation.
`std::atomic`: A wrapper around a value whose reads, writes and updates from several threads at once happen safely and in a defined order.
`std::atomic_ref`: A wrapper giving atomic access to an existing ordinary object for as long as the wrapper lives.
`std::atomic_thread_fence`: Sets an ordering of memory reads and writes around this point for the current thread, without touching any particular variable.
`std::barrier`: A meeting point where a set number of threads wait until all have arrived, then continue; it can be used again.
`std::bfloat16_t`: An optional 16-bit floating-point type with float's range, 8 exponent bits, and only 7 stored significand bits.
`std::bit_cast`: Returns an object of another type with exactly the same bits, for types of equal size that are trivially copyable.
`std::bit_ceil`: Returns the smallest power of two not less than an unsigned value.
`std::bit_floor`: Returns the largest power of two not greater than an unsigned value, or zero for zero.
`std::bit_width`: Returns the number of bits needed to write an unsigned value, zero for zero.
`std::cbegin`: Returns a read-only iterator to the first element of a container or array.
`std::cend`: Returns a read-only iterator to the place just past the last element of a container or array.
`std::cerr`: The standard error stream, which sends each output to the error output at once instead of holding it back.
`std::chrono_literals`: A namespace holding suffixes for time durations: h, min, s, ms, us and ns.
`std::cin`: The standard input stream, usually reading from the keyboard.
`std::clamp`: Returns the value limited to lie between a lower and an upper bound.
`std::common_type_t`: The type that all the given types can be converted to in common.
`std::complex`: A number with a real and an imaginary part, both of a given floating-point type.
`std::condition_variable`: An object that lets threads sleep until another thread notifies them, used together with a mutex and a condition to check.
`std::conditional_t`: The first of two types when a compile-time condition is true, otherwise the second.
`std::conj`: Returns the complex conjugate of a number: the same real part with the imaginary part's sign flipped.
`std::construct_at`: Creates an object at a given memory address and returns a pointer to it; usable at compile time.
`std::convertible_to`: A concept satisfied when one type converts to another both implicitly and by explicit cast.
`std::copyable`: A concept satisfied when objects of a type can be copied, moved and assigned.
`std::coroutine_handle`: A handle referring to a suspended coroutine, used to resume it, check whether it has finished, or destroy it.
`std::cos`: Returns the cosine of an angle given in radians.
`std::count_if`: Returns how many elements of a range make a given test true.
`std::countr_zero`: Returns how many 0 bits come in a row from the lowest bit of an unsigned value.
`std::cout`: The standard output stream object, which writes characters to the program's standard output, usually the console.
`std::cref`: Wraps an object in a reference_wrapper holding a const reference, so a call that copies its arguments, such as a new thread, gets a reference.
`std::decay`: A type trait whose member type is the given type after removing references and const or volatile, and turning arrays and functions into pointers.
`std::decay_t`: The type std::decay gives: the given type with references and const or volatile removed, and arrays and functions turned into pointers.
`std::default_initializable`: A concept satisfied by an object type that can be created with no initializer, value-initialized with empty braces, and default-initialized.
`std::defer_lock`: A tag value passed to a lock such as unique_lock so it takes the mutex without locking it yet.
`std::deque`: A double-ended queue container that adds and removes elements quickly at both its front and its back.
`std::dextents`: An alias for std::extents whose every dimension size is given at run time, taking the index type and the number of dimensions.
`std::distance`: Returns the number of steps needed to go from the first iterator to the second.
`std::domain_error`: An exception type for reporting that an argument lies outside the set of values a mathematical function is defined for.
`std::dynamic_extent`: A constant of type size_t that, used as a size in span or extents, means the size is known only at run time.
`std::enable_if_t`: An alias that names the given type when a compile-time condition is true and removes the template from overload choice otherwise.
`std::equal`: Returns whether two ranges hold equal elements in the same order.
`std::equality_comparable`: A concept satisfied by a type whose values can be compared with == and !=, giving a result usable as bool.
`std::errc`: A scoped enumeration listing the portable error conditions, such as invalid_argument or result_out_of_range, that functions like from_chars report.
`std::exception`: The base class of all exceptions the standard library throws, whose virtual what() member returns a text describing the error.
`std::execution::par`: An execution policy object that lets a standard algorithm run its work in parallel across several threads.
`std::execution::seq`: An execution policy object that makes a standard algorithm run its work one step at a time on the calling thread, never in parallel.
`std::exit`: Ends the program normally with the given status code, running cleanup for static objects but not destroying local variables.
`std::exp`: Returns e, the base of natural logarithms, raised to the power of the given number.
`std::expected`: A class template that holds either an expected value of one type or an error value of another type.
`std::expected::and_then`: Calls a function on the held value and returns its result, which must be another std::expected; an error is passed on unchanged.
`std::expected::or_else`: Calls a function on the held error and returns its result, which must be another std::expected; a value is passed on unchanged.
`std::expected::transform`: Calls a function on the held value and returns a std::expected holding the function's result; an error is passed on unchanged.
`std::extents`: A class template describing the number of dimensions and each dimension's size, each size fixed at compile time or given at run time.
`std::fabs`: Returns the absolute value of a floating-point number.
`std::filesystem::path`: A class that holds a file system path and lets the program join, split and inspect its parts.
`std::fill`: Assigns one value to every element of a range.
`std::float16_t`: An optional fixed-width floating-point type in the 16-bit IEEE 754 half-precision format.
`std::float32_t`: An optional fixed-width floating-point type in the 32-bit IEEE 754 single-precision format.
`std::float64_t`: An optional fixed-width floating-point type in the 64-bit IEEE 754 double-precision format.
`std::floating_point`: A concept satisfied only by floating-point types such as float, double and long double.
`std::floor`: Returns the largest whole number not greater than a floating-point number, as a floating-point value.
`std::fma`: Returns x times y plus z, computed as one operation with a single rounding at the end.
`std::fmax`: Returns the larger of two floating-point numbers; if one of them is NaN, returns the other.
`std::fmin`: Returns the smaller of two floating-point numbers; if one of them is NaN, returns the other.
`std::for_each`: Calls the given function on every element in a range, in order unless an execution policy is passed.
`std::format`: Builds a std::string from a format string, replacing each {} field with the next argument written in its requested style.
`std::forward`: Passes a function's argument on with the same value category it arrived with, so an rvalue stays an rvalue.
`std::forward_as_tuple`: Builds a tuple of references to its arguments, keeping each argument's value category, for passing them on to a constructor.
`std::forward_list`: A singly linked list container whose elements can be inserted and removed quickly anywhere, moving only forward.
`std::fpclassify`: Returns which class a floating-point number falls in: zero, subnormal, normal, infinite or NaN.
`std::free`: Releases a block of memory that malloc, calloc or realloc allocated earlier.
`std::from_chars`: Reads a number from a range of characters without exceptions or locale, returning where parsing stopped and an error code.
`std::function`: A class template that holds any callable object with the given call signature and calls it on request.
`std::future`: A class template giving access to a result that another thread or task will produce, waiting for it when asked.
`std::gcd`: Returns the greatest common divisor of two integers.
`std::generate_n`: Writes the results of calling a function a given number of times into successive positions starting at an output iterator.
`std::generator`: A coroutine return type producing a sequence of values that a range-based for loop reads, one per co_yield.
`std::get`: Returns the element at a compile-time index, or of a given type, from a tuple, pair, array or variant.
`std::getline`: Reads characters from an input stream into a string until a newline or a given delimiter, discarding the delimiter.
`std::hardware_destructive_interference_size`: The minimum distance in bytes between two objects needed to keep them on separate cache lines, avoiding false sharing between threads.
`std::has_single_bit`: Returns true if an unsigned integer is a power of two, meaning exactly one of its bits is set.
`std::hash`: A class template whose function object turns a value into a size_t hash code, used by unordered containers.
`std::hex`: A stream manipulator that makes later integers be written and read in base 16.
`std::hypot`: Returns the square root of the sum of the squares of its arguments, computed without needless overflow or underflow.
`std::ifstream`: An input file stream that opens a file and reads characters from it.
`std::ilogb`: Returns the binary exponent of a floating-point number as an int, the power of two its leading bit stands for.
`std::int16_t`: A signed integer type exactly 16 bits wide.
`std::int64_t`: A signed integer type exactly 64 bits wide.
`std::integral`: A concept satisfied only by integer types, including bool and the character types.
`std::invalid_argument`: An exception type for reporting that a function received an argument value it cannot accept.
`std::invocable`: A concept satisfied when a callable can be called with arguments of the given types.
`std::invoke_result_t`: The type that calling a callable with arguments of the given types returns.
`std::is_arithmetic_v`: A constant that is true when the given type is an integer or floating-point type.
`std::is_constant_evaluated`: Returns true when the call runs during compile-time evaluation of a constant expression, and false at run time.
`std::is_constructible_v`: A constant that is true when an object of the given type can be made from arguments of the other given types.
`std::is_copy_assignable_v`: A constant that is true when an object of the given type can be assigned a copy of another object of that type.
`std::is_default_constructible_v`: A constant that is true when an object of the given type can be made with no arguments.
`std::is_execution_policy_v`: A constant that is true when the given type is an execution policy type such as the type of std::execution::par.
`std::is_floating_point_v`: A constant that is true when the given type is a floating-point type.
`std::is_integral`: A type trait whose value member is true when the given type is an integer type, including bool and character types.
`std::is_integral_v`: A constant that is true when the given type is an integer type, including bool and the character types.
`std::is_invocable_r_v`: A constant that is true when a callable can be called with arguments of the given types and its result converts to a given type.
`std::is_lvalue_reference_v`: A constant that is true when the given type is an lvalue reference type.
`std::is_move_constructible_v`: A constant that is true when an object of the given type can be made from a temporary of that type.
`std::is_nothrow_move_constructible`: A type trait whose value member is true when the given type can be move-constructed without throwing an exception.
`std::is_nothrow_move_constructible_v`: A constant that is true when the given type can be move-constructed without throwing an exception.
`std::is_pointer_v`: A constant that is true when the given type is a pointer to an object or function type, not counting pointers to members.
`std::is_reference`: A type trait whose value member is true when the given type is an lvalue or rvalue reference type.
`std::is_same`: A type trait whose value member is true when its two given types are exactly the same type.
`std::is_same_v`: A constant that is true when its two given types are exactly the same type.
`std::is_signed_v`: A constant that is true when the given type is an arithmetic type that can hold negative values, which includes every floating-point type.
`std::is_void_v`: A constant that is true when the given type is void, possibly const or volatile, and false for every other type.
`std::isalnum`: Returns whether a character is a letter or a digit.
`std::isalpha`: Returns whether a character is a letter.
`std::isdigit`: Returns whether a character is a decimal digit from 0 to 9.
`std::islower`: Returns whether a character is a lowercase letter.
`std::isnan`: Returns whether a floating-point number is NaN, a value that is not a number.
`std::ispanstream`: An input stream that reads characters from a fixed character buffer given as a span, without copying it.
`std::isspace`: Returns whether a character is white space: a space, tab, line break, vertical tab, form feed or carriage return.
`std::istringstream`: An input stream that reads values out of a string.
`std::isupper`: Returns whether a character is an uppercase letter.
`std::isxdigit`: Returns whether a character is a hexadecimal digit: 0 to 9, or a to f in either case.
`std::iterator_traits`: A template that reports facts about an iterator type, such as the type of value it points to and its difference type.
`std::jthread`: A thread that starts running a function at once and, when destroyed, asks it to stop and waits for it to finish.
`std::latch`: A one-use counter that threads count down; threads waiting on it are released once the count reaches zero.
`std::layout_left`: A layout for std::mdspan in which the first index changes fastest through memory, so neighbouring elements of a column sit together.
`std::layout_right`: A layout for std::mdspan in which the last index changes fastest through memory, so neighbouring elements of a row sit together.
`std::layout_stride`: A layout for std::mdspan in which each index steps through memory by its own chosen distance, called a stride.
`std::layout_stride::mapping`: The object that turns a set of std::mdspan indices into a memory position, using the extents and one stride per index.
`std::ldexp`: Multiplies a floating-point number by 2 raised to a given whole-number power and returns the result.
`std::less`: A function object that compares two values with <; written std::less<>, it compares mixed types, letting a set be searched by other key types.
`std::list`: A doubly linked list: a sequence whose elements can be inserted or removed anywhere quickly, but not reached by index.
`std::llabs`: Returns the absolute value of a long long integer.
`std::lock`: Locks two or more mutexes at once in a way that cannot deadlock, whatever order other threads lock them in.
`std::lock_guard`: A lock that locks a mutex when created and unlocks it when destroyed, so the mutex is held for exactly one scope.
`std::log`: Returns the natural logarithm, base e, of a number.
`std::lround`: Rounds a floating-point number to the nearest whole number, halves away from zero, and returns it as a long.
`std::make_pair`: Builds a std::pair from two values, working out the two element types from the arguments.
`std::make_shared`: Creates an object on the heap and returns a std::shared_ptr owning it, in a single memory allocation.
`std::make_unique`: Creates an object on the heap and returns a std::unique_ptr that owns it.
`std::malloc`: Allocates a block of raw memory of the given number of bytes and returns a pointer to it, or a null pointer on failure.
`std::map`: A sorted container of key and value pairs with unique keys, which finds, inserts and removes by key in logarithmic time.
`std::max`: Returns the larger of two values, or the largest value in a list given in braces.
`std::max_element`: Returns an iterator to the largest element in a range, the first one if several are equal.
`std::mdspan`: A view over existing memory as a multidimensional array, indexed with several indices at once; it owns no elements.
`std::memcpy`: Copies a given number of bytes from one memory area to another; the two areas must not overlap.
`std::memory_order_acquire`: The memory ordering for a load or fence: later reads and writes here stay after it, and it sees what preceded the matching release.
`std::memory_order_relaxed`: The memory ordering that makes only the operation itself atomic, with no ordering promised for other reads and writes.
`std::memory_order_release`: The memory ordering for a store or fence: earlier reads and writes in this thread stay before it, and a thread that acquires sees them.
`std::memory_order_seq_cst`: The strictest memory ordering and the default: every such atomic operation appears in one single order agreed by all threads.
`std::min`: Returns the smaller of two values, or the smallest value in a list given in braces.
`std::move`: Casts an object to an rvalue reference so it can be moved from instead of copied; it moves nothing itself.
`std::mt19937`: A Mersenne Twister random number engine producing 32-bit unsigned integers, fast and with a very long period.
`std::multiset`: A sorted container that keeps every value it is given, allowing the same value more than once.
`std::mutex`: A lock that only one thread can hold at a time, used to keep other threads out of shared data.
`std::next_permutation`: Rearranges a range into the next greater ordering of its elements, returning false after wrapping round from the last ordering to the first.
`std::nextafter`: Returns the next representable floating-point value after the first argument in the direction of the second.
`std::nullopt`: A constant meaning a std::optional holds no value.
`std::numbers::pi`: The value of pi as a double constant.
`std::numeric_limits`: A template that gives the properties of a number type, such as its largest and smallest values and its number of digits.
`std::optional`: A wrapper that either holds one value of a given type or holds nothing.
`std::ostringstream`: A stream that writes values into a string, which can then be taken out with its str function.
`std::out_of_range`: An exception thrown when an index or key falls outside the valid range, as at throws it.
`std::pair`: A struct that holds two values, possibly of different types, named first and second.
`std::partial_ordering`: The result type of <=> on floating-point and other types where two values can be unordered; its values are less, equivalent, greater and unordered.
`std::partial_ordering::less`: The std::partial_ordering value meaning the left operand is less than the right.
`std::popcount`: Returns how many bits are set to one in an unsigned integer.
`std::print`: Formats its arguments into text with a format string and writes it to standard output, with no newline added.
`std::printf`: Writes text to standard output using a C format string, with % codes replaced by the following arguments.
`std::println`: Formats its arguments into text with a format string and writes it to standard output, followed by a newline.
`std::promise`: An object that holds a value or exception set by one thread for another thread to receive through its matching std::future.
`std::ptrdiff_t`: The signed integer type that results from subtracting one pointer from another.
`std::puts`: Writes a C string to standard output followed by a newline.
`std::random_device`: A source of random numbers from the hardware or operating system where it has one, usually used once to seed a faster engine.
`std::ranges::adjacent_find`: Finds the first pair of neighbouring equal elements in a range and returns an iterator to the first of them.
`std::ranges::borrowed_iterator_t`: The iterator type of a range, or std::ranges::dangling when the range is a temporary whose iterators would point into destroyed data.
`std::ranges::contains`: Tells whether a range holds a given value, returning true or false.
`std::ranges::count`: Returns how many elements in a range equal a given value.
`std::ranges::count_if`: Returns how many elements in a range make a given test return true.
`std::ranges::dangling`: An empty type returned instead of an iterator when the range passed in was temporary, so the iterator would point to destroyed data.
`std::ranges::find`: Finds the first element in a range equal to a given value and returns an iterator to it, or the end if none.
`std::ranges::forward_range`: A concept for ranges that can be walked through more than once, from start to end, giving the same elements each time.
`std::ranges::greater`: A function object that compares two values with >, used to sort into descending order.
`std::ranges::iterator_t`: The iterator type of a given range type.
`std::ranges::max`: Returns the larger of two values, or the largest element in a range.
`std::ranges::max_element`: Returns an iterator to the largest element in a range, the first one if several are equal.
`std::ranges::min`: Returns the smaller of two values, or the smallest element in a range.
`std::ranges::next_permutation`: Rearranges a range into the next greater ordering of its elements, also reporting whether it wrapped round to the first ordering.
`std::ranges::reverse`: Reverses the order of the elements in a range, in place.
`std::ranges::sort`: Sorts the elements of a range in ascending order, or by a given comparison, in place.
`std::ranges::unique`: Keeps the first of each run of neighbouring equal elements, moving them to the front, and returns the leftover tail to be erased.
`std::real`: Returns the real part of a complex number.
`std::reduce`: Adds up the elements of a range in any order, in parallel when given a parallel execution policy, plus an initial value if given.
`std::ref`: Wraps a variable so that a function or thread which copies its arguments receives a reference to that variable instead of a copy.
`std::reference_wrapper`: A copyable object holding a reference to an object or function, converting back to that reference; a wrapped function can be called through it.
`std::remove_const`: A type trait whose member type is the given type with its top-level const removed.
`std::remove_cv_t`: The given type with its top-level const and volatile removed.
`std::remove_cvref_t`: The given type with any reference removed, then its top-level const and volatile removed.
`std::remove_reference`: A type trait whose member type is the given type with any & or && reference removed.
`std::reverse`: Reverses the order of the elements in a range, in place.
`std::runtime_error`: A standard exception class for errors that can only be found while the program runs; it carries a message string.
`std::same_as`: A concept satisfied only when two types are exactly the same type.
`std::scanf`: Reads formatted input from standard input as a format string directs, stores the values through the given pointers, and returns how many it stored.
`std::scoped_lock`: A lock owner that locks one or more mutexes on creation without risk of deadlock among them, and unlocks them all when destroyed.
`std::set`: A container holding unique keys kept in sorted order, with fast search, insertion and removal.
`std::setw`: A stream manipulator setting the next field's width: the least width of a value written, or the limit on characters read into text.
`std::shared_ptr`: A smart pointer that shares ownership of an object with its copies and deletes the object when the last owning copy is destroyed.
`std::signed_integral`: A concept satisfied by the integer types that can hold negative values.
`std::sin`: Returns the sine of an angle given in radians.
`std::size`: Returns the number of elements in a container or built-in array.
`std::size_t`: The unsigned integer type that sizeof returns, large enough to hold the size in bytes of any object.
`std::sort`: Sorts the elements of a range into ascending order, or by a given comparison; equal elements may change their relative order.
`std::source_location`: A class holding a place in the source code: its file name, line, column and function name.
`std::source_location::current`: Returns a source_location for the point where it is called, or, as a default argument, for the point where the function was called.
`std::span`: A view of a contiguous sequence of objects that owns none of them, holding a pointer to the first one and a length.
`std::sqrt`: Returns the square root of a number.
`std::ssize`: Returns the number of elements in a container or array as a signed integer.
`std::stoi`: Converts the number at the start of a string to an int, throwing an exception if there is none or it does not fit.
`std::stoll`: Converts the number at the start of a string to a long long, throwing an exception if there is none or it does not fit.
`std::strcmp`: Compares two null-terminated character strings, returning a negative, zero or positive value as the first sorts before, equal to or after the second.
`std::string`: A class holding a sequence of characters that grows and shrinks as needed and manages its own memory.
`std::string::npos`: The largest value of the string size type, returned by search functions when nothing is found and meaning "to the end" as a length.
`std::string_view`: A read-only view of a sequence of characters that owns none of them, holding a pointer and a length.
`std::strong_ordering`: The result type of <=> where equal values are fully interchangeable; its values are less, equal and greater.
`std::suspend_always`: A type that always pauses a coroutine when the coroutine awaits it.
`std::swap`: Exchanges the values of two objects.
`std::system_error`: An exception class for errors reported by the operating system or a library, carrying an error code and a message.
`std::this_thread::sleep_for`: Blocks the calling thread for at least the given length of time.
`std::thread`: A class representing one thread of execution; constructing it with a function starts that function running on a new thread.
`std::tie`: Creates a tuple of references to the given variables, used to unpack a tuple into them or to compare several values at once.
`std::to_string`: Converts a number to a std::string holding its decimal text.
`std::tolower`: Returns the lowercase form of a character if it has one, otherwise the character unchanged.
`std::totally_ordered`: A concept satisfied when the values of a type can be compared with ==, !=, <, >, <= and >= consistently, in one total order.
`std::toupper`: Returns the uppercase form of a character if it has one, otherwise the character unchanged.
`std::tuple`: A fixed-size collection of values of possibly different types, reached by position with std::get.
`std::type_info`: A class describing a type, which typeid returns a reference to; objects of it can be compared and give the type's implementation-defined name.
`std::uint32_t`: An unsigned integer type exactly 32 bits wide.
`std::uint64_t`: An unsigned integer type exactly 64 bits wide.
`std::uint8_t`: An unsigned integer type exactly 8 bits wide, holding 0 to 255.
`std::unexpected`: A wrapper for an error value, returned or stored to give a std::expected its error state.
`std::uniform_int_distribution`: A distribution that produces random integers spread evenly over a closed range, drawing on a random number engine as its source.
`std::unique_lock`: A movable owner of a mutex lock that can lock, unlock and relock it, and unlocks it on destruction if still held.
`std::unique_ptr`: A smart pointer that solely owns an object, can be moved but not copied, and deletes the object when it is destroyed.
`std::unordered_map`: A container of key and value pairs with unique keys in a hash table, in no particular order, with fast average search, insertion and removal.
`std::unordered_set`: A container holding unique keys in a hash table, in no particular order, with fast average search, insertion and removal.
`std::unreachable`: Marks a point the program never reaches; reaching it is undefined behaviour, so the compiler may optimize on that promise.
`std::va_list`: A type holding the state needed to step through the extra arguments passed to a function declared with "...".
`std::valarray`: An array of numbers built for element-wise maths, where arithmetic operators and maths functions apply to every element at once.
`std::vector`: A resizable array that keeps its elements contiguous in memory, with fast access by index and fast adding or removing at the end.
`std::views::cartesian_product`: A view of every combination of one element from each given range, each combination a tuple.
`std::views::counted`: A view of the given number of elements starting at an iterator.
`std::views::filter`: A view of only those elements of a range for which a given function returns true.
`std::views::iota`: A view of increasing values made by repeatedly incrementing a start value, stopping before an end value or running without end.
`std::views::istream`: A view that reads values of a given type from an input stream with >>, one at a time, until a read fails.
`std::views::reverse`: A view of the elements of a range in reverse order, without copying them.
`std::views::take`: A view of at most the first given number of elements of a range.
`std::views::transform`: A view that applies a function to each element of a range as the element is read.
`std::views::zip`: A view of tuples grouping the elements at the same position in several ranges, ending with the shortest range.
`std::vprintf`: Prints formatted output to standard output as printf does, taking the arguments from a va_list.
`std::wcout`: The standard output stream for wide characters.
`std::weak_ordering`: The result type of <=> where equivalent values may still differ; its values are less, equivalent and greater.
`struct`: Declares or names a class type whose members and base classes are public unless marked otherwise.
`switch`: Jumps to the case label matching the value of an integer or enumeration expression, or to default if none matches.
`template`: Declares a pattern for functions, classes, variables or aliases built from parameters; template<> specializes one, and .template or ::template marks a dependent member template.
`this`: Gives a pointer to the object a member function was called on; before an explicit first parameter, it makes that parameter name the object.
`threadIdx`: A built-in variable holding the x, y and z index of the calling thread within its block.
`thread_local`: Gives a variable a separate copy for each thread, created for that thread and destroyed when the thread ends.
`throw`: Raises an exception object, passing control to the nearest matching catch handler; alone inside a handler, it raises the current exception again.
`true`: The bool value meaning yes; it converts to the integer 1.
`try`: Begins a block whose exceptions are passed to the catch handlers that follow it.
`typedef`: Declares a new name for an existing type, written in the form of a variable declaration.
`typeid`: Gives a reference to a std::type_info describing a type or the type of an expression; for a polymorphic object, its actual type at run time.
`typename`: Declares a type parameter of a template, or marks a name that depends on a template parameter as naming a type.
`unsigned`: Makes an integer type hold only zero and positive values; alone it means unsigned int.
`using`: Brings a namespace's names or one named member into scope, or declares a new name for a type.
`virtual`: Marks a member function that derived classes can override, so a call through a base pointer or reference runs the object's own version.
`void`: Names the type with no values: as a return type the function returns nothing, and void* points to memory of unknown type.
`volatile`: Tells the compiler that every read and write of the object must actually happen, without being optimized away or combined.
`warpSize`: A built-in variable holding the number of threads in a warp.
`wchar_t`: Names the built-in character type wide enough to hold any character of the system's wide character set.
`while`: Repeats a statement as long as its condition is true, checking the condition before each pass; it also ends a do loop.
