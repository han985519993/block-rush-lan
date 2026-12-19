using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

// IDXGIFactory1::EnumAdapters1, IDXGIAdapter1::GetDesc1.
public static class ArenaGPU {
    [DllImport("dxgi.dll")]
    private static extern int CreateDXGIFactory1(ref Guid iid, out IntPtr factory);
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    public struct Desc {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string Name;
        public uint Vendor, Device, Subsystem, Revision;
        public UIntPtr Dedicated, SystemMemory, Shared;
        public uint Low;
        public int High;
        public uint Flags;
        public string Id { get { return High.ToString()+","+Low.ToString(); } }
    }
    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int EnumAdapter(IntPtr self, uint i, out IntPtr adapter);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int Describe(IntPtr self, out Desc info);
    private static Delegate Method(IntPtr obj, int index, Type type) {
        return Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(Marshal.ReadIntPtr(obj),IntPtr.Size*index),type);
    }
    public static Desc[] List() {
        Guid id = new Guid("770aae78-f26f-4dba-a829-253c83d1b387");
        IntPtr f,a;
        Marshal.ThrowExceptionForHR(CreateDXGIFactory1(ref id, out f));
        var result = new List<Desc>();
        try {
            var next = (EnumAdapter)Method(f,12,typeof(EnumAdapter));
            for (uint i=0; next(f,i,out a)==0; ++i) {
                try {
                    Desc d;
                    if (((Describe)Method(a,10,typeof(Describe)))(a,out d)==0 && (d.Flags & 2)==0) result.Add(d);
                } finally { Marshal.Release(a); }
            }
        } finally { Marshal.Release(f); }
        return result.ToArray();
    }
}
