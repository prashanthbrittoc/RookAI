import errorImage from '../images/error.png'

const NotFound = () => {
  return (
    <div className='flex min-h-screen justify-center items-center'>
      <div className='flex flex-col gap-3 min-h-full justify-center items-center'>
          <img className='h-40 w-40' src={errorImage} alt="Error" />
          <p className='text-4xl font-bold'>404! Page not Found</p>
          <p className='text-gray-500'>Server down right now. Kindly join us later</p>
      </div>
    </div>
  )
}

export default NotFound